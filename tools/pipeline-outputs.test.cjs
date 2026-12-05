'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { installPipelineOutputs, countPipelineOutputs } = require('./pipeline-outputs.cjs');

test('framebuffers with the same attachments share output states across objects, with distinct blends, masks and layouts counted separately', () => {
  const row = { calls: 1, program: 1, target: 3, formats: 'rgba16f', blend: 'off', mask: 15, layout: 'position', mode: 4 };
  const rows = [
    row,
    { ...row, target: 4 },
    { ...row, blend: 'add' },
    { ...row, mask: 0 },
    { ...row, layout: 'packed' },
    { ...row, formats: 'r8' },
    { ...row, program: 2 },
  ];
  assert.deepEqual(countPipelineOutputs(rows), { calls: 7, programs: 2, framebufferPairs: 3, formatPairs: 3, outputStates: 5, layouts: 6 });
});

test('the browser probe follows draw framebuffer bindings, includes multi-draw and stops counting after the first play frame', () => {
  const ext = { multiDrawElementsWEBGL() {} };
  const gl = {
    MAX_DRAW_BUFFERS: 1,
    DRAW_FRAMEBUFFER: 2,
    READ_FRAMEBUFFER: 3,
    FRAMEBUFFER: 4,
    SAMPLES: 5,
    DRAW_BUFFER0: 6,
    COLOR_ATTACHMENT0: 7,
    NONE: 0,
    FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE: 8,
    FRAMEBUFFER_ATTACHMENT_RED_SIZE: 9,
    BLEND: 10,
    FUNC_ADD: 11,
    ONE: 1,
    ZERO: 0,
    drawArrays() {},
    getExtension: () => ext,
    linkProgram() {},
    useProgram() {},
    bindFramebuffer() {},
    colorMask() {},
    getProgramParameter: () => 0,
    getParameter: key => (key === 1 ? 1 : key === 6 ? 7 : 0),
    getFramebufferAttachmentParameter: (_binding, at, property) => (at === 7 && (property === 8 || property === 9) ? 1 : 0),
  };
  class Canvas {
    getContext() {
      return gl;
    }
  }
  const window = { APP: { state: { frame: 0 }, loadTimes: {} } };
  new Function('window', 'HTMLCanvasElement', '(' + installPipelineOutputs.toString() + ')()')(window, Canvas);
  const originalDraw = gl.drawArrays;
  new Canvas().getContext('webgl2');
  const program = {};
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindFramebuffer(gl.FRAMEBUFFER, {});
  gl.drawArrays(4);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, {});
  gl.getExtension('WEBGL_multi_draw').multiDrawElementsWEBGL(4);
  gl.colorMask(false, false, false, false);
  gl.drawArrays(4);
  window.APP.loadTimes.ready = 15;
  window.APP.state.frame++;
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  gl.drawArrays(4);
  window.APP.state.frame++;
  gl.drawArrays(4);
  assert.equal(window.pipelineOutputs.complete(gl), true);
  assert.equal(gl.drawArrays, originalDraw);
  const { programs, rows } = window.pipelineOutputs(gl);
  assert.equal(programs[0].linkedDuring, 'load');
  assert.deepEqual(
    rows.map(({ target, mask, phase, calls }) => [target, mask, phase, calls]),
    [
      [1, 15, 'load', 2],
      [1, 0, 'load', 1],
      [0, 0, 'play', 1],
    ],
  );
});
