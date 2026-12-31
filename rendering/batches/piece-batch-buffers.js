/**
 * The memory of a {@link rendering/batches/piece-batch! | rendering/batches/piece-batch}: how its buffers grow, close up and are copied without a pause.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';
import { BatchRuns } from './batch-runs.js';
import {
  AHEAD_AT,
  AHEAD_BYTES,
  batchAttribute,
  bufferOf,
  createPiecePackTools,
  GL_UNSIGNED_INT,
  INDEX_BYTES,
  packRoom,
} from './piece-batch-pack.js';

const PACK_LEAST = 65536,
  AHEAD_LEAST = PACK_LEAST,
  SMALL_FLOOR_VERTICES = 16384, // floor for initial growth of tiny tended batches so small kinds skip repeated synchronous remakes
  GROW_FAST_VERTICES = 1048576, // below ~20 MB, grow by at least 1.5x to avoid repeated small-step copies while warming up
  GROW_LARGE_MIN = 1.35, // above GROW_FAST_VERTICES, grow by at least 1.35x so large streaming batches do not re-copy every few blocks
  TRUSTED = 4, // times the room there is that one growth takes on what is foreseen: that is an estimate, and a better one the more has come
  SPARE = 1.1, // times what is foreseen, or the room there is where that is more: less is not worth a copy
  KNOWN_AT = 0.5, // share of the room that is taken before it grows again for what is foreseen
  PACK_HYSTERESIS = 0.88; // margin below post-grow occupancy (AHEAD_AT / growth) so growth never immediately triggers compaction

/**
 * Buffer growth, ahead-of-need copying, packing and index staging for `PieceBatch`. Each method takes the batch explicitly;
 * the class in `piece-batch.js` remains a small delegation, with no retained whole-batch CPU index array.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Renderer owning the WebGL 2 context.
 * @param {Function} options.offsetIndices Copy indices on the card, optionally adding a vertex offset.
 * @param {Function} options.load Upload a temporary array to the shared staging buffer.
 * @param {() => WebGLBuffer} options.stagingIndices Live index-staging buffer.
 * @param {() => object} options.quadIndex Live shared quad-index helper.
 * @returns {object} Buffer lifecycle methods taking `batch` as their first argument.
 */
export function createPieceBufferTools({ renderer, offsetIndices, load, stagingIndices, quadIndex }) {
  const { dropPack, tendPack } = createPiecePackTools({ renderer, offsetIndices, quadIndex });

  function claim(batch, vertexCount, count) {
    if (batch.packing) batch.dropPack();
    const vertexStart = batch.vertexRuns.claim(vertexCount),
      start = batch.indexed ? batch.indexRuns.claim(count) : vertexStart;
    // Full before the larger buffers were ready: they are finished now, and only if they too are short does the batch grow whole.
    if (batch.ahead && short(batch)) batch.finishAhead(true);
    if (short(batch)) grow(batch);
    return { vertexStart, start };
  }

  function short(batch) {
    return batch.vertexRuns.end > batch.held.vertices || batch.indexRuns.end > batch.held.indices;
  }

  // Call once a frame, outside any render, for a batch that pieces stream into: begins larger buffers before the present
  // ones are full and fills them `bytes` at a time, so no single frame copies the whole batch. Returns the GPU bytes written
  // or allocated during this frame so callers can account for them in a shared frame budget. An untended batch grows at once.
  function tend(batch, bytes = AHEAD_BYTES) {
    batch.tended = true;
    if (batch.ahead) return batch.stepAhead(bytes);
    if (batch.held.vertices >= AHEAD_LEAST && !batch.needsPack() && batch.nearlyFull()) {
      batch.beginAhead();
      return batch.stepAhead(bytes);
    }
    return 0;
  }

  function canFit(batch, vertexCount, indexCount = 0) {
    if (batch.held.vertices < PACK_LEAST) return true;
    return (
      batch.vertexRuns.canFit(vertexCount, batch.held.vertices) &&
      (!batch.indexed || batch.indexRuns.canFit(indexCount, batch.held.indices))
    );
  }

  function prepareRoom(batch, vertexCount, indexCount = 0) {
    if (canFit(batch, vertexCount, indexCount)) return true;
    const needV = batch.vertexRuns.end + vertexCount,
      needI = batch.indexed ? batch.indexRuns.end + indexCount : 0;
    if (batch.ahead) {
      if (batch.ahead.vertices >= needV && (!batch.indexed || batch.ahead.indices >= needI)) return false;
      batch.dropAhead();
    }
    beginAhead(batch, needV, needI);
    return false;
  }

  // The vertices of all pieces that are in or on their way, and of those its owner says are still to come (`toCome`).
  const allToHold = batch => batch.vertexRuns.end - batch.vertexRuns.gaps.reduce((sum, [, count]) => sum + count, 0) + (batch.toCome ?? 0);

  function nearlyFull(batch) {
    if (batch.toCome !== null) return allToHold(batch) > batch.held.vertices && batch.vertexRuns.end > batch.held.vertices * KNOWN_AT;
    return batch.vertexRuns.end > batch.held.vertices * AHEAD_AT || (batch.indexed && batch.indexRuns.end > batch.held.indices * AHEAD_AT);
  }

  function growthFor(batch) {
    if (batch.held.vertices < GROW_FAST_VERTICES) return Math.max(batch.fit.growth, 1.5);
    return Math.max(batch.fit.growth, GROW_LARGE_MIN);
  }

  function beginAhead(batch, minVertices = 0, minIndices = 0) {
    batch.dropPack();
    const { vertices: held } = batch.held,
      wished = batch.toCome ? Math.min(Math.max(allToHold(batch) * SPARE, held * SPARE), held * TRUSTED) : held * growthFor(batch),
      vertices = Math.max(minVertices, Math.ceil(wished)),
      share = vertices / Math.max(1, held); // the indices grow with the vertices
    batch.ahead = {
      geometry: new THREE.BufferGeometry(),
      vertices,
      indices: batch.indexed ? Math.max(minIndices, Math.ceil(batch.held.indices * share)) : 0,
      length: batch.held.vertices, // what the present buffers hold, to be copied across
      indexLength: batch.held.indices,
      made: 0, // attributes whose larger buffer exists (one is made a frame: a new buffer is cleared to zero)
      indexMade: false,
      attribute: 0, // the attribute being copied, and how many of its bytes are across
      copied: 0,
      indexCopied: 0,
      written: [], // [vertexStart, vertexCount, start, count] of pieces written to the present buffers meanwhile
      writtenAt: 0, // cursor into `written` so replay is paced across frames instead of bursting on finishAhead
    };
    if (batch.quadFaces) quadIndex().prepare(vertices);
  }

  // A piece was written to the present buffers: the larger ones being filled take it when they take over.
  function writtenAhead(batch, vertexStart, vertexCount, start, count) {
    if (batch.ahead) batch.ahead.written.push(vertexStart, vertexCount, start, count);
  }

  function replayWritten(batch, gl, old, geometry, written, from, to) {
    let bytes = 0;
    for (let i = from; i < to; i += 4) {
      if (written[i + 1] > 0) {
        for (const [name, type, itemSize] of batch.layout) {
          const bpv = itemSize * type.BYTES_PER_ELEMENT,
            span = written[i + 1] * bpv;
          gl.bindBuffer(gl.COPY_READ_BUFFER, bufferOf(old.attributes[name]));
          gl.bindBuffer(gl.COPY_WRITE_BUFFER, bufferOf(geometry.attributes[name]));
          gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, written[i] * bpv, written[i] * bpv, span);
          bytes += span;
        }
      }
      if (batch.indexed && written[i + 3] > 0) {
        offsetIndices(old.index.buffer, geometry.index.buffer, written[i + 2], written[i + 2], written[i + 3], 0);
        bytes += written[i + 3] * INDEX_BYTES;
      }
    }
    return bytes;
  }

  // One frame's share of filling the larger buffers: a buffer made, or up to `bytes` copied; then they take over.
  // Returns the bytes allocated or copied so callers can pace against a shared per-frame upload budget.
  function stepAhead(batch, bytes) {
    if (bytes <= 0) return 0;
    const gl = renderer.getContext(),
      ahead = batch.ahead;
    if (ahead.made < batch.layout.length) {
      const entry = batch.layout[ahead.made++],
        [name, type, itemSize] = entry,
        allocBytes = ahead.vertices * itemSize * type.BYTES_PER_ELEMENT,
        buffer = gl.createBuffer();
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
      gl.bufferData(gl.COPY_WRITE_BUFFER, allocBytes, gl.STATIC_DRAW);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      ahead.geometry.setAttribute(name, batchAttribute(buffer, entry, ahead.vertices));
      return Math.min(bytes, allocBytes);
    }
    if (batch.indexed && !ahead.indexMade) {
      // a buffer of indices must be an index buffer from its first binding on: Three's own binding is given back
      const allocBytes = ahead.indices * INDEX_BYTES,
        buffer = gl.createBuffer(),
        bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, allocBytes, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
      ahead.geometry.setIndex(new THREE.GLBufferAttribute(buffer, GL_UNSIGNED_INT, 1, INDEX_BYTES, ahead.indices));
      ahead.indexMade = true;
      return Math.min(bytes, allocBytes);
    }
    let left = bytes,
      copied = 0;
    while (left > 0 && ahead.attribute < batch.layout.length) {
      const [name, type, itemSize] = batch.layout[ahead.attribute],
        all = ahead.length * itemSize * type.BYTES_PER_ELEMENT,
        share = Math.min(left, all - ahead.copied);
      gl.bindBuffer(gl.COPY_READ_BUFFER, bufferOf(batch.geometry.attributes[name]));
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, bufferOf(ahead.geometry.attributes[name]));
      if (share > 0) gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, ahead.copied, ahead.copied, share);
      ahead.copied += share;
      copied += share;
      left -= share;
      if (ahead.copied >= all) {
        ahead.attribute++;
        ahead.copied = 0;
      }
    }
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    if (batch.indexed && left > 0 && ahead.indexCopied < ahead.indexLength) {
      const share = Math.min(Math.ceil(left / INDEX_BYTES), ahead.indexLength - ahead.indexCopied);
      offsetIndices(batch.geometry.index.buffer, ahead.geometry.index.buffer, ahead.indexCopied, ahead.indexCopied, share, 0);
      ahead.indexCopied += share;
      const span = share * INDEX_BYTES;
      copied += span;
      left -= span;
    }
    if (ahead.attribute >= batch.layout.length && ahead.indexCopied >= ahead.indexLength) {
      const old = batch.geometry,
        { geometry, written } = ahead;
      while (left > 0 && ahead.writtenAt < written.length) {
        const span = replayWritten(batch, gl, old, geometry, written, ahead.writtenAt, ahead.writtenAt + 4);
        ahead.writtenAt += 4;
        copied += span;
        left -= span;
      }
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    }
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    const quads = batch.quadFaces ? quadIndex() : null;
    if (
      quads &&
      left > 0 &&
      ahead.attribute >= batch.layout.length &&
      ahead.writtenAt >= ahead.written.length &&
      !quads.isReady(ahead.vertices)
    ) {
      quads.prepare(ahead.vertices);
      const qSpan = quads.stepPrepare(left);
      copied += qSpan;
      left -= qSpan;
    }
    if (
      ahead.attribute >= batch.layout.length &&
      ahead.indexCopied >= ahead.indexLength &&
      ahead.writtenAt >= ahead.written.length &&
      (!quads || quads.isReady(ahead.vertices))
    )
      batch.finishAhead(false);
    return copied;
  }

  // The larger buffers take the present ones' place, with what was written since each part of them was copied. `now`: the
  // batch is full, so whatever is still to be made or copied is done at once.
  function finishAhead(batch, now) {
    if (now) {
      const ahead = batch.ahead,
        quads = batch.quadFaces ? quadIndex() : null;
      while (
        batch.ahead === ahead &&
        !(
          ahead.attribute >= batch.layout.length &&
          ahead.indexCopied >= ahead.indexLength &&
          ahead.writtenAt >= ahead.written.length &&
          (!quads || quads.isReady(ahead.vertices))
        )
      )
        stepAhead(batch, Infinity);
      if (batch.ahead !== ahead) return; // the last step finished it
    }
    const gl = renderer.getContext(),
      { geometry, vertices, indices, written, writtenAt } = batch.ahead,
      old = batch.geometry;
    replayWritten(batch, gl, old, geometry, written, writtenAt, written.length);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    if (batch.quadFaces) quadIndex().attach(geometry, vertices);
    geometry.boundingSphere = old.boundingSphere;
    batch.geometry = geometry;
    for (const mesh of batch.views.keys()) mesh.geometry = geometry;
    batch.held = { vertices, indices };
    batch.ahead = null;
    batch.discard(old);
  }

  // Lets go of the larger buffers being filled: the batch is about to be made anew (grown whole, packed, emptied or freed).
  function dropAhead(batch) {
    if (!batch.ahead) return;
    batch.discard(batch.ahead.geometry);
    batch.ahead = null;
  }

  // A piece's source indices converted and shifted to their vertex range, then staged through the small shared buffer.
  function writeIndices(batch, start, count, array, first, vertexStart) {
    const gl = renderer.getContext();
    let source;
    if (!vertexStart && array instanceof Uint32Array)
      source = !first && count === array.length ? array : array.subarray(first, first + count);
    else {
      // WebGL's multi-draw takes 32-bit indices. Convert and offset one piece at a time, then let the source go.
      source = new Uint32Array(count);
      for (let i = 0; i < count; i++) source[i] = array[first + i] + vertexStart;
    }
    load(gl, source, true);
    offsetIndices(stagingIndices(), batch.geometry.index.buffer, 0, start, count, 0);
  }

  // Larger buffers: at least what is asked of them now, what was reserved or set at the start, and grown over the old ones.
  // Both vertices and indices are copied across on the card.
  function grow(batch) {
    batch.dropAhead();
    batch.dropPack();
    const smallTended = batch.tended && batch.held.vertices < AHEAD_LEAST,
      growth = smallTended ? Math.max(growthFor(batch), 2) : growthFor(batch),
      resV = batch.reserved?.vertices ?? 0,
      resI = batch.reserved?.indices ?? 0;
    batch.reserved = null;
    const floorV = smallTended && !batch.held.vertices ? SMALL_FLOOR_VERTICES : 0,
      size = (needed, room, reserved, held, floor) =>
        needed > held ? Math.max(needed, room, reserved, floor, Math.ceil(held * growth)) : held,
      vertices = size(batch.vertexRuns.end, batch.room.vertices, resV, batch.held.vertices, floorV),
      indices = size(batch.indexRuns.end, batch.room.indices, resI, batch.held.indices, 0),
      length = batch.held.vertices;
    remake(batch, vertices, indices, (gl, bytes) => gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, length * bytes));
    batch.held = { vertices, indices };
  }

  // Ensures the batch can hold at least `vertices` vertices (and `indices` indices when indexed) in one allocation.
  // Before the first piece establishes the attribute layout, records a transient reservation consumed on the first claim;
  // afterwards grows once if current buffers are smaller. Returns true when GPU buffers were reallocated now.
  function reserve(batch, vertices, indices = 0) {
    const needV = Math.max(0, Math.ceil(vertices || 0)),
      needI = batch.indexed ? Math.max(0, Math.ceil(indices || 0)) : 0;
    if (!needV && !needI) return false;
    if (!batch.layout) {
      batch.reserved = {
        vertices: Math.max(batch.reserved?.vertices ?? 0, needV),
        indices: Math.max(batch.reserved?.indices ?? 0, needI),
      };
      return false;
    }
    if (needV <= batch.held.vertices && needI <= batch.held.indices) return false;
    batch.dropAhead();
    batch.dropPack();
    const nextV = Math.max(needV, batch.room.vertices, batch.held.vertices),
      nextI = batch.indexed ? Math.max(needI, batch.room.indices, batch.held.indices) : batch.held.indices,
      length = batch.held.vertices;
    remake(batch, nextV, nextI, (gl, bytes) => gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, length * bytes));
    batch.held = { vertices: nextV, indices: nextI };
    batch.reserved = null;
    return true;
  }

  // Packs the pieces together, one after another, into buffers `room` times what they fill, once they fill less than `use`
  // of the ones they are in (a buffer only ever grows, and pieces are let go): vertices are copied on the card, and each
  // piece's indices are rebuilt from its old buffer for its new vertex range; an empty batch gives its room back.
  function needsPack(batch, use = batch.fit.use) {
    // A tended batch grows ahead at AHEAD_AT; cap compaction below post-grow occupancy (AHEAD_AT / growth) with
    // hysteresis so growth never immediately triggers compaction, and none packs while a piece is on its way.
    const effectiveUse = batch.tended ? Math.min(use * AHEAD_AT, (AHEAD_AT / growthFor(batch)) * PACK_HYSTERESIS) : use;
    return (
      batch.pieces.length > 0 &&
      !batch.uploads.size &&
      batch.held.vertices >= PACK_LEAST &&
      batch.used.vertices < batch.held.vertices * effectiveUse
    );
  }

  function pack(batch) {
    const { vertices: filled, indices: filledIndices } = batch.used;
    if (!batch.needsPack()) return false;
    batch.dropAhead();
    batch.dropPack();
    if (!filled) {
      batch.empty();
      return true;
    }
    const room = packRoom(batch),
      vertices = Math.ceil(filled * room),
      indices = Math.ceil(filledIndices * room);
    remake(
      batch,
      vertices,
      indices,
      (gl, bytes) => {
        let to = 0;
        for (const piece of batch.pieces) {
          if (!piece) continue;
          gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, piece.vertexStart * bytes, to * bytes, piece.vertexCount * bytes);
          to += piece.vertexCount;
        }
      },
      (source, target) => {
        let vertexAt = 0,
          indexAt = 0;
        for (const piece of batch.pieces) {
          if (!piece) continue;
          offsetIndices(source, target, piece.start, indexAt, piece.count, vertexAt - piece.vertexStart);
          vertexAt += piece.vertexCount;
          indexAt += piece.count;
        }
      },
    );
    let at = 0,
      indexAt = 0;
    for (const piece of batch.pieces) {
      if (!piece) continue;
      piece.vertexStart = at;
      at += piece.vertexCount;
      if (batch.indexed) {
        piece.start = indexAt;
        indexAt += piece.count;
      } else piece.start = batch.quadFaces ? (piece.vertexStart / 4) * 6 : piece.vertexStart;
    }
    batch.held = { vertices, indices };
    batch.vertexRuns = new BatchRuns(at);
    batch.indexRuns = new BatchRuns(indexAt);
    return true;
  }

  // New buffers on the card in place of the old ones: room for `vertices` in each attribute's and `indices` in the index
  // buffer, filled by copy(gl, bytes a vertex) from the old attribute buffers and an optional piece-wise index copy.
  function remake(batch, vertices, indices, copy, indexCopy = null) {
    const gl = renderer.getContext(),
      old = batch.geometry;
    batch.geometry = new THREE.BufferGeometry();
    for (const entry of batch.layout) {
      const [name, type, itemSize] = entry,
        bytes = itemSize * type.BYTES_PER_ELEMENT,
        buffer = gl.createBuffer();
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
      gl.bufferData(gl.COPY_WRITE_BUFFER, vertices * bytes, gl.STATIC_DRAW);
      if (batch.held.vertices) {
        gl.bindBuffer(gl.COPY_READ_BUFFER, bufferOf(old.attributes[name]));
        copy(gl, bytes);
        gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      }
      batch.geometry.setAttribute(name, batchAttribute(buffer, entry, vertices));
    }
    if (batch.indexed) {
      const buffer = gl.createBuffer();
      // a buffer of indices must be an index buffer from its first binding on, and that binding belongs to whichever vertex
      // array Three bound last: it is given back what it had
      const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices * INDEX_BYTES, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
      if (batch.held.indices) {
        if (indexCopy) indexCopy(old.index.buffer, buffer);
        else offsetIndices(old.index.buffer, buffer, 0, 0, batch.held.indices, 0);
      }
      batch.geometry.setIndex(new THREE.GLBufferAttribute(buffer, GL_UNSIGNED_INT, 1, INDEX_BYTES, indices));
    }
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    if (batch.quadFaces) quadIndex().attach(batch.geometry, vertices);
    batch.geometry.boundingSphere = old.boundingSphere;
    for (const mesh of batch.views.keys()) mesh.geometry = batch.geometry;
    batch.discard(old);
  }

  return {
    claim,
    canFit,
    prepareRoom,
    short,
    tend,
    nearlyFull,
    beginAhead,
    writtenAhead,
    stepAhead,
    finishAhead,
    dropAhead,
    dropPack,
    tendPack,
    writeIndices,
    grow,
    reserve,
    needsPack,
    pack,
    remake,
  };
}
