import * as THREE from 'three';
import { BatchRuns } from './batch-runs.js';

const GL_TYPE = new Map([
  [Float32Array, 5126],
  [Int8Array, 5120],
  [Uint8Array, 5121],
]);
const GL_UNSIGNED_INT = 5125,
  INDEX_BYTES = 4,
  PACK_LEAST = 65536,
  AHEAD_AT = 0.85,
  AHEAD_BYTES = 4 << 20,
  AHEAD_LEAST = PACK_LEAST,
  GROW_FAST_VERTICES = 1048576; // below ~20 MB, grow by at least 1.5x to avoid repeated small-step copies while warming up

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

  function nearlyFull(batch) {
    return batch.vertexRuns.end > batch.held.vertices * AHEAD_AT || (batch.indexed && batch.indexRuns.end > batch.held.indices * AHEAD_AT);
  }

  function growthFor(batch) {
    return batch.held.vertices < GROW_FAST_VERTICES ? Math.max(batch.fit.growth, 1.5) : batch.fit.growth;
  }

  function beginAhead(batch, minVertices = 0, minIndices = 0) {
    batch.dropPack();
    const growth = growthFor(batch);
    batch.ahead = {
      geometry: new THREE.BufferGeometry(),
      vertices: Math.max(minVertices, Math.ceil(batch.held.vertices * growth)),
      indices: batch.indexed ? Math.max(minIndices, Math.ceil(batch.held.indices * growth)) : 0,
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
          gl.bindBuffer(gl.COPY_READ_BUFFER, old.attributes[name].buffer);
          gl.bindBuffer(gl.COPY_WRITE_BUFFER, geometry.attributes[name].buffer);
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
      const [name, type, itemSize, normalized] = batch.layout[ahead.made++],
        allocBytes = ahead.vertices * itemSize * type.BYTES_PER_ELEMENT,
        buffer = gl.createBuffer();
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
      gl.bufferData(gl.COPY_WRITE_BUFFER, allocBytes, gl.STATIC_DRAW);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      const attribute = new THREE.GLBufferAttribute(buffer, GL_TYPE.get(type), itemSize, type.BYTES_PER_ELEMENT, ahead.vertices);
      attribute.normalized = normalized;
      ahead.geometry.setAttribute(name, attribute);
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
      gl.bindBuffer(gl.COPY_READ_BUFFER, batch.geometry.attributes[name].buffer);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, ahead.geometry.attributes[name].buffer);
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
    if (ahead.attribute >= batch.layout.length && ahead.indexCopied >= ahead.indexLength && ahead.writtenAt >= ahead.written.length)
      batch.finishAhead(false);
    return copied;
  }

  // The larger buffers take the present ones' place, with what was written since each part of them was copied. `now`: the
  // batch is full, so whatever is still to be made or copied is done at once.
  function finishAhead(batch, now) {
    if (now) {
      const ahead = batch.ahead;
      while (
        batch.ahead === ahead &&
        !(ahead.attribute >= batch.layout.length && ahead.indexCopied >= ahead.indexLength && ahead.writtenAt >= ahead.written.length)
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

  // Paced compaction: allocates one buffer per frame and copies pieces across within `bytes` per frame, so shrinking a
  // fragmented batch never stalls a live frame with a multi-tens-of-megabytes synchronous GPU copy. Any add/remove/grow
  // aborts the in-progress compaction cleanly via `dropPack`.
  function beginPack(batch) {
    batch.dropAhead();
    const { vertices: filled, indices: filledIndices } = batch.used,
      vertices = Math.ceil(filled * batch.fit.room),
      indices = Math.ceil(filledIndices * batch.fit.room),
      plan = [];
    let at = 0,
      indexAt = 0;
    for (const piece of batch.pieces) {
      if (!piece) continue;
      plan.push({ piece, vertexStart: at, indexStart: indexAt });
      at += piece.vertexCount;
      if (batch.indexed) indexAt += piece.count;
    }
    batch.packing = {
      geometry: new THREE.BufferGeometry(),
      vertices,
      indices,
      filledVertices: at,
      filledIndices: indexAt,
      plan,
      made: 0,
      indexMade: false,
      attrIdx: 0,
      pieceIdx: 0,
      indexPieceIdx: 0,
    };
  }

  function stepPack(batch, bytes) {
    const gl = renderer.getContext(),
      packing = batch.packing;
    if (!packing || bytes <= 0) return 0;
    if (packing.made < batch.layout.length) {
      const [name, type, itemSize, normalized] = batch.layout[packing.made++],
        allocBytes = packing.vertices * itemSize * type.BYTES_PER_ELEMENT,
        buffer = gl.createBuffer();
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
      gl.bufferData(gl.COPY_WRITE_BUFFER, allocBytes, gl.STATIC_DRAW);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      const attribute = new THREE.GLBufferAttribute(buffer, GL_TYPE.get(type), itemSize, type.BYTES_PER_ELEMENT, packing.vertices);
      attribute.normalized = normalized;
      packing.geometry.setAttribute(name, attribute);
      return Math.min(bytes, allocBytes);
    }
    if (batch.indexed && !packing.indexMade) {
      const allocBytes = packing.indices * INDEX_BYTES,
        buffer = gl.createBuffer(),
        bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, allocBytes, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
      packing.geometry.setIndex(new THREE.GLBufferAttribute(buffer, GL_UNSIGNED_INT, 1, INDEX_BYTES, packing.indices));
      packing.indexMade = true;
      return Math.min(bytes, allocBytes);
    }
    let left = bytes,
      copied = 0;
    while (left > 0 && packing.attrIdx < batch.layout.length) {
      const [name, type, itemSize] = batch.layout[packing.attrIdx],
        bpv = itemSize * type.BYTES_PER_ELEMENT;
      gl.bindBuffer(gl.COPY_READ_BUFFER, batch.geometry.attributes[name].buffer);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, packing.geometry.attributes[name].buffer);
      while (left > 0 && packing.pieceIdx < packing.plan.length) {
        const entry = packing.plan[packing.pieceIdx++],
          span = entry.piece.vertexCount * bpv;
        gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, entry.piece.vertexStart * bpv, entry.vertexStart * bpv, span);
        copied += span;
        left -= span;
      }
      if (packing.pieceIdx >= packing.plan.length) {
        packing.attrIdx++;
        packing.pieceIdx = 0;
      }
    }
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    if (batch.indexed && left > 0 && packing.attrIdx >= batch.layout.length) {
      while (left > 0 && packing.indexPieceIdx < packing.plan.length) {
        const entry = packing.plan[packing.indexPieceIdx++];
        offsetIndices(
          batch.geometry.index.buffer,
          packing.geometry.index.buffer,
          entry.piece.start,
          entry.indexStart,
          entry.piece.count,
          entry.vertexStart - entry.piece.vertexStart,
        );
        const span = entry.piece.count * INDEX_BYTES;
        copied += span;
        left -= span;
      }
    }
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    if (packing.attrIdx >= batch.layout.length && (!batch.indexed || packing.indexPieceIdx >= packing.plan.length)) finishPack(batch);
    return copied;
  }

  function finishPack(batch) {
    const { geometry, vertices, indices, filledVertices, filledIndices, plan } = batch.packing,
      old = batch.geometry;
    if (batch.quadFaces) quadIndex().attach(geometry, vertices);
    geometry.boundingSphere = old.boundingSphere;
    for (let i = 0; i < plan.length; i++) {
      const { piece, vertexStart, indexStart } = plan[i];
      piece.vertexStart = vertexStart;
      piece.start = batch.indexed ? indexStart : batch.quadFaces ? (vertexStart / 4) * 6 : vertexStart;
    }
    batch.geometry = geometry;
    for (const mesh of batch.views.keys()) mesh.geometry = geometry;
    batch.held = { vertices, indices };
    batch.vertexRuns = new BatchRuns(filledVertices);
    batch.indexRuns = new BatchRuns(filledIndices);
    batch.packing = null;
    batch.discard(old);
  }

  function dropPack(batch) {
    if (!batch.packing) return;
    batch.discard(batch.packing.geometry);
    batch.packing = null;
  }

  function tendPack(batch, bytes = AHEAD_BYTES, use = batch.fit.use) {
    if (batch.packing) return stepPack(batch, bytes);
    if (batch.ahead || !batch.needsPack(use)) return 0;
    if (!batch.used.vertices) {
      batch.empty();
      return 0;
    }
    beginPack(batch);
    return stepPack(batch, bytes);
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

  // Larger buffers: at least what is asked of them now and what was said at the start, and half as large again as the old ones.
  // Both vertices and indices are copied across on the card.
  function grow(batch) {
    batch.dropAhead();
    batch.dropPack();
    const growth = growthFor(batch),
      size = (needed, room, held) => (needed > held ? Math.max(needed, room, Math.ceil(held * growth)) : held),
      vertices = size(batch.vertexRuns.end, batch.room.vertices, batch.held.vertices),
      indices = size(batch.indexRuns.end, batch.room.indices, batch.held.indices),
      length = batch.held.vertices;
    remake(batch, vertices, indices, (gl, bytes) => gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, length * bytes));
    batch.held = { vertices, indices };
  }

  // Packs the pieces together, one after another, into buffers `room` times what they fill, once they fill less than `use`
  // of the ones they are in (a buffer only ever grows, and pieces are let go): vertices are copied on the card, and each
  // piece's indices are rebuilt from its old buffer for its new vertex range; an empty batch gives its room back.
  function needsPack(batch, use = batch.fit.use) {
    // a tended batch grows before it is full, so it is packed a little later: else it would be packed back as soon as it grew;
    // and none is packed while a piece is on its way, whose room packing would not know of
    return (
      !batch.uploads.size &&
      batch.held.vertices >= PACK_LEAST &&
      batch.used.vertices < batch.held.vertices * use * (batch.tended ? AHEAD_AT : 1)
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
    const vertices = Math.ceil(filled * batch.fit.room),
      indices = Math.ceil(filledIndices * batch.fit.room);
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
    for (const [name, type, itemSize, normalized] of batch.layout) {
      const bytes = itemSize * type.BYTES_PER_ELEMENT,
        buffer = gl.createBuffer();
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
      gl.bufferData(gl.COPY_WRITE_BUFFER, vertices * bytes, gl.STATIC_DRAW);
      if (batch.held.vertices) {
        gl.bindBuffer(gl.COPY_READ_BUFFER, old.attributes[name].buffer);
        copy(gl, bytes);
        gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      }
      const attribute = new THREE.GLBufferAttribute(buffer, GL_TYPE.get(type), itemSize, type.BYTES_PER_ELEMENT, vertices);
      attribute.normalized = normalized;
      batch.geometry.setAttribute(name, attribute);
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
    needsPack,
    pack,
    remake,
  };
}
