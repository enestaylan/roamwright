'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { formatPipelines, watchPipelines } = require('./pipeline-watch.cjs');

// A stand-in WebGL2 context recording the calls that reach it, and a page around it with a three.js-like renderer.
function fakePage() {
  const calls = [];
  class WebGL2RenderingContext {}
  const C = WebGL2RenderingContext.prototype;
  Object.assign(WebGL2RenderingContext, { READ_FRAMEBUFFER: 0x8ca8, BLEND: 0x0be2 });
  Object.assign(C, { READ_FRAMEBUFFER: 0x8ca8, BLEND: 0x0be2, GENERATE_MIPMAP_HINT: 0x8192, FASTEST: 0x1101, NICEST: 0x1102 });
  for (const name of [
    'useProgram',
    'bindFramebuffer',
    'enable',
    'disable',
    'blendFunc',
    'blendFuncSeparate',
    'blendEquation',
    'blendEquationSeparate',
    'colorMask',
    'drawArrays',
    'drawElements',
    'drawArraysInstanced',
    'drawElementsInstanced',
    'drawRangeElements',
    'hint',
  ])
    C[name] = function (...a) {
      calls.push([name, ...a]);
    };
  const frames = [];
  const page = {
    WebGL2RenderingContext,
    requestAnimationFrame: f => frames.push(f),
    performance: { now: () => page.now, mark: () => {} },
    now: 0,
  };
  page.window = page;
  const tick = t => {
    page.now = t;
    for (const f of frames.splice(0)) f(t);
  };
  return { page, calls, gl: new WebGL2RenderingContext(), tick };
}

function install(page, options) {
  // the init script stands on page globals alone: run it with the fake page's as its globals
  const run = new Function(
    'window',
    'WebGL2RenderingContext',
    'requestAnimationFrame',
    'performance',
    `(${watchPipelines.toString()})(${JSON.stringify(options)})`,
  );
  run(page, page.WebGL2RenderingContext, page.requestAnimationFrame, page.performance);
}

test('watchPipelines records each new program, target, blend, mask, mode and layout once, naming the object drawn', () => {
  const { page, gl, tick } = fakePage();
  const program = {};
  const draw = object => page.APP.renderer.renderBufferDirect(null, null, object.geometry, object.material, object, null);
  page.APP = {
    renderer: {
      info: { programs: [{ program, name: 'standard' }] },
      renderBufferDirect: () => gl.drawElements(4, 6, 5123, 0),
    },
  };
  install(page, { debugName: 'APP' });
  tick(16); // the watch takes the renderer at its first frame
  const tent = {
    name: 'tent',
    material: {
      type: 'MeshStandardMaterial',
      color: { getHexString: () => 'a08060' },
      roughness: 0.9,
      transparent: true,
      opacity: 0.5,
      vertexColors: true,
    },
    geometry: { attributes: { position: { itemSize: 3, array: new Float32Array(3) } } },
  };
  gl.useProgram(program);
  draw(tent);
  draw(tent);
  gl.enable(gl.BLEND);
  gl.blendFunc(770, 771);
  draw(tent);
  const fresh = page.__pipelines.fresh;
  assert.equal(fresh.length, 2);
  assert.deepEqual(
    fresh.map(e => [e.what, e.programName, e.target, e.blend, e.layout]),
    [
      ['tent MeshStandardMaterial', 'standard', 'screen', 'opaque', 'position3Flo'],
      ['tent MeshStandardMaterial', 'standard', 'screen', '770/771/770/771', 'position3Flo'],
    ],
  );
  assert.equal(fresh[0].look, '#a08060 r0.9 t0.5 vc');
  assert.deepEqual(formatPipelines([{ ...fresh[0], at: 12 }], ''), [
    '12 ms tent MeshStandardMaterial: program 1 standard into screen, opaque, mask 1111 [position3Flo] {#a08060 r0.9 t0.5 vc}',
  ]);
  assert.equal(page.__pipelines.since(1e9).length, 0);
});

test("logDraws sends a run of hints before each frame's first draw, as many as its number modulo 4 plus one, and names every draw", () => {
  const { page, gl, calls, tick } = fakePage();
  page.APP = { renderer: { renderBufferDirect: () => {} } };
  install(page, { debugName: 'APP' });
  tick(16);
  page.__pipelines.logDraws(true);
  tick(33); // frame 1: two hints
  gl.drawArrays(4, 0, 3);
  gl.drawArrays(1, 0, 2);
  tick(50); // frame 2: three hints
  gl.drawArrays(4, 0, 3);
  const sent = calls.map(c => c[0]).filter(n => n === 'hint' || n.startsWith('draw'));
  assert.deepEqual(sent, ['hint', 'hint', 'drawArrays', 'drawArrays', 'hint', 'hint', 'hint', 'drawArrays']);
  // every hint changes the value, so none is a call that changes nothing
  const modes = calls.filter(c => c[0] === 'hint').map(c => c[2]);
  assert.deepEqual(modes, [0x1101, 0x1102, 0x1101, 0x1102, 0x1101]);
  const recent = page.__pipelines.recent();
  assert.deepEqual(
    recent.map(f => [f.seq, f.t, f.draws.length]),
    [
      [1, 33, 2],
      [2, 50, 1],
    ],
  );
  assert.match(recent[0].draws[1], /^\(no object\) \| .* \| mode 1 \| pulls $/);
  page.__pipelines.logDraws(false);
  assert.deepEqual(page.__pipelines.recent(), []);
});
