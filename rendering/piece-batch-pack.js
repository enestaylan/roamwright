import * as THREE from 'three';
import { BatchRuns } from './batch-runs.js';

export const GL_TYPE = new Map([
  [Float32Array, 5126],
  [Int8Array, 5120],
  [Uint8Array, 5121],
]);
export const GL_UNSIGNED_INT = 5125,
  INDEX_BYTES = 4,
  AHEAD_BYTES = 4 << 20,
  AHEAD_AT = 0.85,
  // Leave a tended batch safely below AHEAD_AT after compaction (~79% full) so packing never immediately triggers growth.
  TENDED_PACK_ROOM = 1.26;

/**
 * Target headroom multiplier for compacting `batch`: tended batches keep enough room to stay below
 * `AHEAD_AT`, preventing pack-then-grow oscillation.
 *
 * @param {object} batch PieceBatch instance.
 * @returns {number}
 */
export function packRoom(batch) {
  return batch.tended ? Math.max(batch.fit.room, TENDED_PACK_ROOM) : batch.fit.room;
}

/**
 * Paced GPU buffer compaction for `PieceBatch`: allocates one target buffer per frame and copies
 * pieces across within a caller-provided byte share so shrinking a fragmented batch never stalls
 * a live frame with a synchronous whole-batch GPU copy.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Renderer owning the WebGL 2 context.
 * @param {Function} options.offsetIndices Copy indices on the card, optionally adding a vertex offset.
 * @param {() => object} options.quadIndex Live shared quad-index helper.
 * @returns {{ dropPack: Function, tendPack: Function }} Compaction lifecycle helpers taking `batch` first.
 */
export function createPiecePackTools({ renderer, offsetIndices, quadIndex }) {
  function beginPack(batch) {
    batch.dropAhead();
    const { vertices: filled, indices: filledIndices } = batch.used,
      room = packRoom(batch),
      vertices = Math.ceil(filled * room),
      indices = Math.ceil(filledIndices * room),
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

  return { dropPack, tendPack };
}
