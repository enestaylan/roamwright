// The WebGL calls the frame recorders wrap, with no rendering behind them.
export function fakeGL() {
  return {
    DRAW_FRAMEBUFFER: 1,
    READ_FRAMEBUFFER: 2,
    getExtension: () => null,
    bufferData() {},
    bufferSubData() {},
    copyBufferSubData() {},
    texImage2D() {},
    linkProgram() {},
    useProgram() {},
    bindFramebuffer() {},
    drawArrays() {},
  };
}

/**
 * Holds a fake card to WebGL 2's rule for buffers: the first binding decides whether a buffer holds indices, and one that does goes
 * nowhere else but to the copy targets. Also to what Chrome makes of it: at each fence it reads the new buffers whose usage is a
 * `READ` one through ARRAY_BUFFER, so that one of indices breaks the rule inside the browser, which may take the context away.
 * @param {object} gl - The fake, with the targets' names and its own `bindBuffer`, `bufferData` and `fenceSync`.
 * @returns {object} The same fake, which now throws where a card would refuse.
 */
export function holdBufferRule(gl) {
  const { bindBuffer, bufferData, fenceSync } = gl,
    holdsIndices = new Map(),
    bound = new Map(),
    toRead = new Set();
  return Object.assign(gl, {
    STREAM_READ: 0x88e1,
    STREAM_COPY: 0x88e2,
    STATIC_READ: 0x88e5,
    DYNAMIC_READ: 0x88e9,
    bindBuffer(target, buffer) {
      const indices = target === gl.ELEMENT_ARRAY_BUFFER,
        copies = target === gl.COPY_READ_BUFFER || target === gl.COPY_WRITE_BUFFER;
      if (buffer && !holdsIndices.has(buffer)) holdsIndices.set(buffer, indices);
      else if (buffer && holdsIndices.get(buffer) !== indices && !(copies && holdsIndices.get(buffer)))
        throw new Error('bindBuffer: a buffer of indices and another are not one');
      bound.set(target, buffer);
      bindBuffer.call(gl, target, buffer);
    },
    bufferData(target, data, usage) {
      if ([gl.STREAM_READ, gl.STATIC_READ, gl.DYNAMIC_READ].includes(usage)) toRead.add(bound.get(target));
      bufferData.call(gl, target, data, usage);
    },
    fenceSync(...args) {
      for (const buffer of toRead) if (holdsIndices.get(buffer)) throw new Error('fenceSync: Chrome binds a buffer of indices elsewhere');
      toRead.clear();
      return fenceSync.apply(gl, args);
    },
  });
}
