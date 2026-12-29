/**
 * The figures and the layout a {@link rendering/batches/piece-batch! | rendering/batches/piece-batch} packs its buffers by.
 *
 * ```js
 * const room = packRoom({ tended: false, fit: { room: 1.1 } }); // how much larger than what it holds
 * ```
 *
 * @level matter
 * @need a batch's buffers made small again after much was taken out of it
 * @module
 */

import * as THREE from 'three';
import { attributeStore } from '../../geometry/meshes/geometry-view.js';
import { BatchRuns } from './batch-runs.js';

/** The number WebGL gives each kind of array a batch keeps. */
const GL_TYPE = new Map([
  [Float32Array, 5126],
  [Int8Array, 5120],
  [Uint8Array, 5121],
]);
/**
 * Figures of a batch's memory. `GL_UNSIGNED_INT`: the number WebGL gives an unsigned integer, an index of four bytes, and `INDEX_BYTES` its size. A batch
 * makes more room ahead of need, `AHEAD_BYTES` at a time, once it is `AHEAD_AT` full; one that is tended is closed up to leave
 * `TENDED_PACK_ROOM` times what it holds, which stays under that mark.
 */
export const GL_UNSIGNED_INT = 5125,
  INDEX_BYTES = 4,
  AHEAD_BYTES = 4 << 20,
  AHEAD_AT = 0.85,
  // Leave a tended batch safely below AHEAD_AT after compaction (~79% full) so packing never immediately triggers growth.
  TENDED_PACK_ROOM = 1.26;

/**
 * A batch's layout, from the first geometry written to it: for each attribute `[name, array type, numbers stored to a vertex,
 * normalized, numbers drawn]`. A padded colour stores four numbers and draws three (`paddedColour` of geometry-view.js).
 *
 * @param {THREE.BufferGeometry} geometry
 * @returns {Array<[string, Function, number, boolean, number]>}
 */
export function layoutOf(geometry) {
  return Object.entries(geometry.attributes).map(([name, attribute]) => {
    const { array, width } = attributeStore(attribute);
    return [name, array.constructor, width, attribute.normalized, attribute.itemSize];
  });
}

/**
 * The attribute a batch draws from `buffer`, holding `vertices` vertices laid out as `entry` of {@link layoutOf} says: the
 * buffer as it is, or a view of the numbers drawn where fewer are drawn than stored.
 *
 * @param {WebGLBuffer} buffer
 * @param {[string, Function, number, boolean, number]} entry
 * @param {number} vertices
 * @returns {THREE.GLBufferAttribute | THREE.InterleavedBufferAttribute}
 */
export function batchAttribute(buffer, [, type, itemSize, normalized, drawn], vertices) {
  const stored = new THREE.GLBufferAttribute(buffer, GL_TYPE.get(type), itemSize, type.BYTES_PER_ELEMENT, vertices);
  stored.normalized = normalized;
  if (drawn === itemSize) return stored;
  // The view is made empty and given the buffer after: Three's constructor reads its data's array (for reading numbers on the
  // page), and a buffer that lives only on the card has none.
  const view = new THREE.InterleavedBufferAttribute(undefined, drawn, 0, normalized);
  view.data = stored;
  return view;
}

/**
 * The buffer on the card under a batch's attribute (made by {@link batchAttribute}).
 *
 * @param {THREE.BufferAttribute | THREE.InterleavedBufferAttribute} attribute The attribute.
 * @returns {WebGLBuffer} The buffer.
 */
export function bufferOf(attribute) {
  return (attribute.isInterleavedBufferAttribute ? attribute.data : attribute).buffer;
}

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
      const entry = batch.layout[packing.made++],
        [name, type, itemSize] = entry,
        allocBytes = packing.vertices * itemSize * type.BYTES_PER_ELEMENT,
        buffer = gl.createBuffer();
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
      gl.bufferData(gl.COPY_WRITE_BUFFER, allocBytes, gl.STATIC_DRAW);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      packing.geometry.setAttribute(name, batchAttribute(buffer, entry, packing.vertices));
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
      gl.bindBuffer(gl.COPY_READ_BUFFER, bufferOf(batch.geometry.attributes[name]));
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, bufferOf(packing.geometry.attributes[name]));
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
