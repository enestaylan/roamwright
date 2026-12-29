/**
 * Moves triangles' vertex numbers from one place on the graphics card to another without bringing them back to the page.
 *
 * ```js
 * const moveIndices = createIndexOffsetter(renderer); // (source, target, from, to, count, vertexOffset)
 * ```
 *
 * @level matter
 * @need triangles moved about within the card's memory
 * @module
 */

/**
 * Copy unsigned indices between GPU element buffers, adding a vertex offset when a piece changes its vertex range.
 * Same-offset copies never leave the card. An offset move or pack rebuilds one piece through a temporary CPU array:
 * WebGL cannot use an element buffer for transform feedback, so retaining a whole batch's indices would otherwise be
 * the only way to rewrite them. The temporary array is let go as soon as its staged copy reaches the card.
 *
 * @param {THREE.WebGLRenderer} renderer Renderer owning the WebGL 2 context.
 * @returns {(source: WebGLBuffer, target: WebGLBuffer, sourceStart: number, targetStart: number, count: number, vertexOffset: number) => void}
 *   Copy `count` indices from `sourceStart` to `targetStart`, in elements. Copy bindings are left empty.
 */
export function createIndexOffsetter(renderer) {
  let gl = null,
    staging = null;

  return function offsetIndices(source, target, sourceStart, targetStart, count, vertexOffset) {
    if (!count) return;
    // Creating a batch class needs no GL context: Node fixtures and worker-side shape code use the same factory.
    gl ??= renderer.getContext();
    if (!vertexOffset) {
      gl.bindBuffer(gl.COPY_READ_BUFFER, source);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, target);
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, sourceStart * 4, targetStart * 4, count * 4);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      return;
    }
    if (!staging) {
      staging = gl.createBuffer();
      const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, staging); // an index buffer from its first binding on
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
    }
    const shifted = new Uint32Array(count);
    gl.bindBuffer(gl.COPY_READ_BUFFER, source);
    gl.getBufferSubData(gl.COPY_READ_BUFFER, sourceStart * 4, shifted);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    for (let i = 0; i < count; i++) shifted[i] += vertexOffset;
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, staging);
    gl.bufferData(gl.COPY_WRITE_BUFFER, shifted, gl.STREAM_COPY);
    gl.bindBuffer(gl.COPY_READ_BUFFER, staging);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, target);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, targetStart * 4, count * 4);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
  };
}
