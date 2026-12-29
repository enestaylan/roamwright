/**
 * Puts a geometry too big for one frame's upload budget on the card by ranges, over several frames.
 *
 * Three.js creates a geometry's GPU buffers the first time it draws it, each with one `gl.bufferData` carrying the whole
 * array: a mesh of a few hundred thousand vertices sends ten megabytes in a frame, and the GPU process holds that frame while
 * it takes them in. Here that first draw is made with each large array's buffer created at its size only (Three.js still
 * makes and keeps the buffer, so nothing it tracks changes), and the bytes follow with `gl.bufferSubData` a frame's share at a
 * time. An attribute's `onUpload` callback (which may free its CPU array) is held until its last range has been written.
 *
 * The geometry must not be drawn where anyone sees it until the ranges are done: its buffers hold zeros until then (the
 * pre-show sends a geometry by ranges only while nothing in the scene shows it).
 *
 * ```js
 * const { available } = createUploadRanges(null); // false: this page's card cannot
 * const sources = uploadSources(geometry); // what would be sent
 * ```
 *
 * @level matter
 * @need a mesh of a million points sent to the card over several frames
 * @module
 */

import { releaseIndexArray, releasePositionArray, rememberUploadedBuffer } from '../../geometry/meshes/geometry-view.js';

const WHOLE = { done: () => true, step: () => 0 };
const noop = () => {};

/**
 * The typed arrays a geometry's buffers are made from, each once (attributes of one interleaved buffer share it), with what
 * holds each array's `onUpload` callback: the attribute or the interleaved buffer.
 *
 * @param {import('three').BufferGeometry} geometry
 * @returns {Array<{ owner: object, array: ArrayBufferView }>}
 */
export function uploadSources(geometry) {
  const sources = [];
  const seen = new Set();
  const add = attribute => {
    if (!attribute || attribute.isGLBufferAttribute) return;
    const owner = attribute.isInterleavedBufferAttribute ? attribute.data : attribute;
    const array = owner?.array;
    if (!array?.byteLength || seen.has(array)) return;
    seen.add(array);
    sources.push({ owner, array });
  };
  for (const name in geometry.attributes) add(geometry.attributes[name]);
  add(geometry.index);
  return sources;
}

/**
 * Create the ranged uploader for one WebGL2 context.
 *
 * @param {WebGL2RenderingContext | null | undefined} gl The renderer's context (`renderer.getContext()`).
 * @returns {{ available: boolean, begin: (geometry: import('three').BufferGeometry, draw: () => void) =>
 *   { step: (maxBytes: number) => number, done: () => boolean } }}
 */
export function createUploadRanges(gl) {
  const available = !!(
    gl &&
    typeof gl.bufferData === 'function' &&
    typeof gl.bufferSubData === 'function' &&
    typeof gl.getParameter === 'function' &&
    gl.COPY_WRITE_BUFFER !== undefined
  );

  /**
   * Make Three.js create `geometry`'s buffers by calling `draw` (a render that includes it), each allocated at its size
   * only, and return the task that writes their bytes by ranges.
   *
   * @param {import('three').BufferGeometry} geometry Geometry Three.js has not yet put on the card.
   * @param {() => void} draw A synchronous render that makes Three.js upload the geometry.
   * @returns {{ step: (maxBytes: number) => number, done: () => boolean }} `step` writes up to `maxBytes` (at least one
   *   element) and returns the bytes written; `done` is true once every array is on the card and its `onUpload` has run.
   */
  function begin(geometry, draw) {
    if (!available) {
      draw();
      return WHOLE;
    }
    const pending = new Map();
    for (const source of uploadSources(geometry)) {
      const { owner } = source;
      // Three.js calls onUploadCallback right after its bufferData: an attribute that frees its array then must keep it
      // until the last range. An own property shadows the prototype's no-op, so it is put back as it was.
      source.held = Object.hasOwn(owner, 'onUploadCallback') ? owner.onUploadCallback : null;
      owner.onUploadCallback = noop;
      source.buffer = null;
      source.written = 0; // elements
      pending.set(source.array, source);
    }
    if (!pending.size) {
      draw();
      return WHOLE;
    }

    const bufferData = gl.bufferData;
    gl.bufferData = function (target, data, usage, ...rest) {
      const source = data && typeof data === 'object' ? pending.get(data) : undefined;
      if (!source || source.buffer) return bufferData.call(gl, target, data, usage, ...rest);
      source.buffer = gl.getParameter(target === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING);
      source.isIndex = target === gl.ELEMENT_ARRAY_BUFFER;
      return bufferData.call(gl, target, data.byteLength, usage);
    };
    try {
      draw();
    } catch (error) {
      for (const source of pending.values()) release(source, false);
      throw error;
    } finally {
      gl.bufferData = bufferData;
    }

    const queue = [];
    for (const source of pending.values()) {
      if (source.buffer) queue.push(source);
      else release(source); // already on the card, or not drawn: nothing to write
    }
    let at = 0;

    // Puts the array's onUpload back and, once its bytes are all on the card, calls it as Three.js would have.
    function release(source, uploaded = !!source.buffer) {
      const { owner, held } = source;
      if (held) owner.onUploadCallback = held;
      else delete owner.onUploadCallback;
      if (uploaded && source.buffer && (held === releasePositionArray || held === releaseIndexArray))
        rememberUploadedBuffer(owner, source.buffer, source.array, source.isIndex);
      if (uploaded) owner.onUploadCallback.call(owner);
      source.buffer = null;
    }

    function step(maxBytes) {
      let wrote = 0;
      if (at >= queue.length) return 0;
      const before = gl.getParameter(gl.COPY_WRITE_BUFFER_BINDING);
      try {
        // The copy target takes vertex and index buffers alike and is no vertex array's state, so writing here leaves what
        // Three.js has bound (its vertex array's index buffer, the array buffer) as it was.
        while (at < queue.length) {
          const source = queue[at];
          const { array, buffer } = source;
          const size = array.BYTES_PER_ELEMENT;
          const room = Math.max(1, Math.floor((maxBytes - wrote) / size));
          if (wrote > 0 && maxBytes - wrote < size) break;
          const count = Math.min(room, array.length - source.written);
          gl.bindBuffer(gl.COPY_WRITE_BUFFER, buffer);
          gl.bufferSubData(gl.COPY_WRITE_BUFFER, source.written * size, array, source.written, count);
          source.written += count;
          wrote += count * size;
          if (source.written < array.length) break;
          release(source);
          at++;
        }
      } finally {
        gl.bindBuffer(gl.COPY_WRITE_BUFFER, before);
      }
      return wrote;
    }

    return { step, done: () => at >= queue.length };
  }

  return { available, begin };
}
