/**
 * One list of triangles shared by everything built of four-cornered faces, which then need none of their own.
 *
 * ```js
 * const corners = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
 * checkQuadGeometry(corners, 0, 4); // throws where they are not whole faces
 * ```
 *
 * @level matter
 * @need walls and signs of four corners that share one list of triangles
 * @module
 */

import { GLBufferAttribute } from 'three';
import { fillQuadIndices } from '../../geometry/meshes/quad-parts.js';

const INDEX_BYTES = 4;
const BYTES_PER_FACE = 6 * INDEX_BYTES;
const SYNC_CHUNK_FACES = 65536;
const rendererIndices = new WeakMap();

/**
 * Shared face indices address whole four-vertex faces from an unindexed input.
 *
 * @param {THREE.BufferGeometry} geometry The geometry.
 * @param {number} first Its first vertex to be drawn: must be 0.
 * @param {number} count How many: must be all, four to a face. Anything else throws.
 */
export function checkQuadGeometry(geometry, first, count) {
  if (geometry.index || first !== 0 || count !== geometry.attributes.position.count || count % 4) {
    throw new TypeError('Expected complete four-vertex faces');
  }
}

function facesFor(vertices) {
  return 2 ** Math.ceil(Math.log2(Math.max(1, Math.ceil(vertices / 4))));
}

/**
 * One GPU index pattern shared by a renderer's batches of four-vertex faces.
 *
 * @param {THREE.WebGLRenderer} renderer The renderer.
 * @returns {object} The shared index, which grows to the largest number of faces asked for.
 */
export function quadIndexFor(renderer) {
  const existing = rendererIndices.get(renderer);
  if (existing) return existing;
  const sizes = new Map(),
    leases = new Map();
  let attribute = null,
    faces = 0,
    staging = null,
    scratch = null,
    pending = null;

  function allocIndexBuffer(gl, count) {
    const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, count * BYTES_PER_FACE, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
    return buffer;
  }

  function ensureStaging(gl) {
    if (staging) return;
    staging = gl.createBuffer();
    // WebGL 2 requires both ends of copyBufferSubData to share index-buffer type from first bind.
    const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, staging);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
  }

  function writeFaceChunk(gl, targetBuffer, fromFace, faceCount) {
    ensureStaging(gl);
    const needed = faceCount * 6;
    if (!scratch || scratch.length < needed) scratch = new Uint32Array(needed);
    const slice = scratch.length === needed ? scratch : scratch.subarray(0, needed);
    fillQuadIndices(slice, fromFace, faceCount);
    gl.bindBuffer(gl.COPY_READ_BUFFER, staging);
    gl.bufferData(gl.COPY_READ_BUFFER, slice, gl.STREAM_COPY);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, targetBuffer);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, fromFace * BYTES_PER_FACE, faceCount * BYTES_PER_FACE);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
  }

  function commitBuffer(gl, newBuffer, count) {
    const oldBuffer = attribute?.buffer ?? null;
    attribute = new GLBufferAttribute(newBuffer, gl.UNSIGNED_INT, 1, INDEX_BYTES, count * 6);
    faces = count;
    scratch = null; // release the temporary staging array once the resized index buffer is on the GPU
    // Swapping to a fresh GLBufferAttribute makes Three.js WebGLBindingStates rebind VAOs cleanly.
    for (const geometry of leases.keys()) geometry.setIndex(attribute);
    if (oldBuffer) gl.deleteBuffer(oldBuffer);
  }

  function dropPending(gl) {
    if (!pending) return;
    if (pending.buffer) gl.deleteBuffer(pending.buffer);
    pending = null;
    scratch = null;
  }

  function prepareFaces(target) {
    if (target <= faces) return true;
    if (pending && pending.target >= target) return false;
    const gl = renderer.getContext();
    dropPending(gl);
    pending = { target, buffer: null, copiedFaces: 0, copyEnd: attribute ? faces : 0, filledFaces: attribute ? faces : 0 };
    return false;
  }

  function stepPrepare(bytes) {
    if (!pending || bytes <= 0) return 0;
    const gl = renderer.getContext();
    if (!pending.buffer) {
      pending.buffer = allocIndexBuffer(gl, pending.target);
      return Math.min(bytes, pending.target * BYTES_PER_FACE);
    }
    let left = bytes,
      moved = 0;
    if (pending.copiedFaces < pending.copyEnd && left > 0) {
      const share = Math.min(pending.copyEnd - pending.copiedFaces, Math.max(1, Math.floor(left / BYTES_PER_FACE)));
      const span = share * BYTES_PER_FACE,
        offset = pending.copiedFaces * BYTES_PER_FACE;
      gl.bindBuffer(gl.COPY_READ_BUFFER, attribute.buffer);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, pending.buffer);
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, offset, offset, span);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      pending.copiedFaces += share;
      moved += span;
      left -= span;
    }
    while (
      pending.copiedFaces >= pending.copyEnd &&
      pending.filledFaces < pending.target &&
      (!Number.isFinite(left) || left >= BYTES_PER_FACE || moved === 0)
    ) {
      const maxChunk = Number.isFinite(left) ? Math.max(1, Math.floor(left / BYTES_PER_FACE)) : SYNC_CHUNK_FACES;
      const share = Math.min(pending.target - pending.filledFaces, maxChunk, SYNC_CHUNK_FACES);
      writeFaceChunk(gl, pending.buffer, pending.filledFaces, share);
      const span = share * BYTES_PER_FACE;
      pending.filledFaces += share;
      moved += span;
      left -= span;
    }
    if (pending.copiedFaces >= pending.copyEnd && pending.filledFaces >= pending.target) {
      const { buffer, target } = pending;
      pending = null;
      commitBuffer(gl, buffer, target);
    }
    return moved;
  }

  function resize(count) {
    const gl = renderer.getContext();
    if (count > faces) {
      prepareFaces(count);
      while (pending) stepPrepare(Infinity);
      return;
    }
    if (count === faces && attribute) return;
    dropPending(gl);
    // Shrinking copies the existing prefix GPU-to-GPU into a fresh buffer with zero CPU work.
    const newBuffer = allocIndexBuffer(gl, count);
    if (attribute) {
      gl.bindBuffer(gl.COPY_READ_BUFFER, attribute.buffer);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, newBuffer);
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, 0, count * BYTES_PER_FACE);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    } else {
      for (let from = 0; from < count; from += SYNC_CHUNK_FACES)
        writeFaceChunk(gl, newBuffer, from, Math.min(SYNC_CHUNK_FACES, count - from));
    }
    commitBuffer(gl, newBuffer, count);
  }

  const index = {
    isReady(vertices) {
      return facesFor(vertices) <= faces;
    },
    prepare(vertices) {
      return prepareFaces(facesFor(vertices));
    },
    stepPrepare(bytes) {
      return stepPrepare(bytes);
    },
    attach(geometry, vertices) {
      const size = facesFor(vertices);
      if (size > faces) resize(size);
      sizes.set(size, (sizes.get(size) || 0) + 1);
      leases.set(geometry, size);
      geometry.setIndex(attribute);
    },
    release(geometry) {
      const size = leases.get(geometry);
      if (!size) return;
      // Three disposes the index with its geometry unless it is detached first.
      geometry.setIndex(null);
      leases.delete(geometry);
      const count = sizes.get(size) - 1;
      if (count) sizes.set(size, count);
      else sizes.delete(size);
      if (!sizes.size) {
        const gl = renderer.getContext();
        dropPending(gl);
        if (attribute) gl.deleteBuffer(attribute.buffer);
        if (staging) gl.deleteBuffer(staging);
        attribute = null;
        staging = null;
        scratch = null;
        faces = 0;
      } else if (!count && !pending) {
        const largest = Math.max(...sizes.keys());
        if (largest <= faces / 4) resize(largest);
      }
    },
  };
  rendererIndices.set(renderer, index);
  return index;
}
