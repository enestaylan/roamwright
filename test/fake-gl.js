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
