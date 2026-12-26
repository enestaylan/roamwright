/**
 * A piece's arrays reach a batch's buffers by way of a small buffer of their own, copied across on the card: written straight into a large
 * buffer the card is still drawing from, they made the driver copy the whole of it first (tens of megabytes for a city's walls: a frame of
 * 40 to 80 ms each time a block streamed in). One staging buffer serves the vertex data and one the indices (a buffer of indices may only
 * be copied to another); each is given new storage for every piece, so nothing ever waits for the one before.
 *
 * @level matter
 * @module
 */

/**
 * The two small buffers one renderer's batches are filled through, made with the first piece.
 *
 * @returns {{ load: (gl: WebGL2RenderingContext, array: ArrayBufferView, indices: boolean) => void,
 *   stage: (gl: WebGL2RenderingContext, array: ArrayBufferView, toByte: number, indices: boolean) => void, stagingIndices: () => WebGLBuffer }}
 *   `load` puts an array into the staging buffer of vertices or of indices; `stage` copies it on into the buffer bound to `COPY_WRITE_BUFFER`,
 *   from the byte `toByte`; `stagingIndices` is the buffer that holds the indices.
 */
export function createPieceStaging() {
  let staging = null,
    stagingIndices = null;
  function load(gl, array, indices) {
    if (!staging) {
      staging = gl.createBuffer();
      stagingIndices = gl.createBuffer();
      const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, stagingIndices); // an index buffer from its first binding on
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
    }
    gl.bindBuffer(gl.COPY_READ_BUFFER, indices ? stagingIndices : staging);
    gl.bufferData(gl.COPY_READ_BUFFER, array, gl.STREAM_COPY);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  }
  function stage(gl, array, toByte, indices) {
    load(gl, array, indices);
    gl.bindBuffer(gl.COPY_READ_BUFFER, indices ? stagingIndices : staging);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, toByte, array.byteLength);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  }

  return { load, stage, stagingIndices: () => stagingIndices };
}
