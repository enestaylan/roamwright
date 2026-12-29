/**
 * Reads numbers back from the graphics card without holding a frame up. To read a buffer at once is to wait until the card has done
 * all it was given before, up to twenty milliseconds in a frame that is seen. So the part asked for is copied on the card into a
 * buffer of its own, and read some frames later, when the card says that the copy is made.
 *
 * ```js
 * const reading = readBack(null, null, { bytes: 16, Typed: Float32Array }); // step it once a frame until it is done
 * ```
 *
 * @level matter
 * @need numbers fetched back from the graphics card without a stutter
 * @module
 */

/** What `readBack` yields while the card has not come to the copy: nothing is gained by asking again in the same frame. */
export const WAITS = Symbol('the card has not come to it');

const bindingOf = (gl, isIndex) => (isIndex ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING);

/** Does something with a buffer bound where its kind belongs, and puts back what was bound there. */
function withBound(gl, buffer, isIndex, act) {
  // the bound array of vertices would keep a buffer of indices for itself
  const array = isIndex ? gl.getParameter(gl.VERTEX_ARRAY_BINDING) : null;
  if (array) gl.bindVertexArray(null);
  const target = isIndex ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER,
    bound = gl.getParameter(bindingOf(gl, isIndex));
  gl.bindBuffer(target, buffer);
  const answer = act(target);
  gl.bindBuffer(target, bound);
  if (array) gl.bindVertexArray(array);
  return answer;
}

/**
 * Reads part of a buffer back. A generator: it yields `WAITS` until the card has made its copy. Whoever runs it passes `true` to
 * `next` when the numbers are wanted at once, whatever they hold up.
 * @param {WebGL2RenderingContext | null} gl
 * @param {WebGLBuffer | null} buffer
 * @param {object} part
 * @param {number} [part.from=0] - The first byte.
 * @param {number} part.bytes - How many.
 * @param {new (length: number) => ArrayBufferView} part.Typed - What its numbers are.
 * @param {boolean} [part.isIndex=false] - Whether it is a buffer of indices.
 * @returns {Generator<symbol, ArrayBufferView | null, boolean | undefined>} The numbers, or null where there are none.
 */
export function* readBack(gl, buffer, { from = 0, bytes, Typed, isIndex = false }) {
  if (!gl || !buffer || bytes <= 0 || from < 0) return null;
  const out = new Typed(bytes / Typed.BYTES_PER_ELEMENT),
    holds = withBound(gl, buffer, isIndex, target => from + bytes <= gl.getBufferParameter(target, gl.BUFFER_SIZE));
  if (!holds) return null;
  if (yield WAITS) {
    withBound(gl, buffer, isIndex, target => gl.getBufferSubData(target, from, out));
    return out;
  }
  const copy = gl.createBuffer();
  withBound(gl, copy, isIndex, target => {
    // Never a READ usage: at the fence Chrome reads such a buffer for itself through ARRAY_BUFFER, where one of indices may not be
    // bound, and the page can lose its context by it. Reading takes no longer without.
    gl.bufferData(target, bytes, gl.STREAM_COPY);
    const source = gl.getParameter(gl.COPY_READ_BUFFER_BINDING);
    gl.bindBuffer(gl.COPY_READ_BUFFER, buffer);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, target, from, 0, bytes);
    gl.bindBuffer(gl.COPY_READ_BUFFER, source);
  });
  const made = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  try {
    while (gl.getSyncParameter(made, gl.SYNC_STATUS) !== gl.SIGNALED) if (yield WAITS) break;
    withBound(gl, copy, isIndex, target => gl.getBufferSubData(target, 0, out));
  } finally {
    gl.deleteSync(made);
    gl.deleteBuffer(copy);
  }
  return out;
}
