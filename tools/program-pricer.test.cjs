'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { median, pricerScript, roundOrder, saltSource, stagesOfCensusProgram } = require('./program-pricer.cjs');

test('a fresh shader gets a salted main after #version', () => {
  const salted = saltSource('#version 300 es\nprecision highp float;\nvoid main() { gl_FragColor = vec4(1.0); }', 'abc');
  assert.match(salted, /^#version 300 es\n#define main main_abc\n/);
  assert.match(salted, /#undef main\nvoid main\(\) \{ main_abc\(\); \}\n$/);
});

test('a shader renewed by a census has its old salt replaced everywhere', () => {
  const renewed = '#version 300 es\n#define main main_47106\nvoid main(){}\n#undef main\nvoid main() { main_47106(); }\n';
  const salted = saltSource(renewed, 'r1');
  assert.equal(salted.includes('47106'), false);
  assert.equal(salted.split('main_r1').length - 1, 2);
});

test('text with no main function is left as it is', () => {
  assert.equal(saltSource('#version 300 es\nfloat f(){return 1.0;}', 'x'), '#version 300 es\nfloat f(){return 1.0;}');
});

test('median of odd, even and empty lists', () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), null);
});

test('each round takes every program once, from another start, reversed every other round', () => {
  for (let round = 0; round < 4; round++) {
    const order = roundOrder(7, round);
    assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4, 5, 6]);
  }
  assert.deepEqual(roundOrder(6, 0), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(roundOrder(6, 1), [1, 0, 5, 4, 3, 2]);
  assert.deepEqual(roundOrder(0, 3), []);
});

test('a census program splits into its vertex and fragment stages', () => {
  const lines = '#version 300 es\nvoid main(){}\n#version 300 es\nprecision highp float;\nvoid main(){}'.split('\n');
  const { vertex, fragment } = stagesOfCensusProgram(lines);
  assert.equal(vertex, '#version 300 es\nvoid main(){}\n');
  assert.equal(fragment, '#version 300 es\nprecision highp float;\nvoid main(){}');
  assert.throws(() => stagesOfCensusProgram(['void main(){}']));
});

// A WebGL2 stand-in: links finish after two completion checks, a fence passes on its second check, and the units given to
// samplers are kept so the test can see each sampler had its own.
function fakeContext(units, linkFails) {
  let completionChecks = 0;
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    LINK_STATUS: 3,
    ACTIVE_UNIFORMS: 4,
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: 5,
    TRIANGLES: 6,
    SYNC_GPU_COMMANDS_COMPLETE: 7,
    TIMEOUT_EXPIRED: 8,
    SAMPLER_2D: 20,
    SAMPLER_CUBE_SHADOW: 21,
    FLOAT_VEC3: 22,
    sources: [],
    createShader: kind => ({ kind }),
    createProgram: () => ({}),
    shaderSource: (shader, text) => gl.sources.push(text),
    compileShader() {},
    attachShader() {},
    linkProgram() {},
    getExtension: () => ({ COMPLETION_STATUS_KHR: 9 }),
    getParameter: () => 32,
    getProgramParameter(program, name) {
      if (name === 9) return ++completionChecks % 2 === 0;
      if (name === gl.LINK_STATUS) return !linkFails;
      if (name === gl.ACTIVE_UNIFORMS) return 3;
      return 0;
    },
    getProgramInfoLog: () => 'broken',
    getShaderInfoLog: () => '',
    getActiveUniform: (program, i) =>
      [
        { name: 'map', type: gl.SAMPLER_2D, size: 1 },
        { name: 'colour', type: gl.FLOAT_VEC3, size: 1 },
        { name: 'shadows[0]', type: gl.SAMPLER_CUBE_SHADOW, size: 2 },
      ][i],
    getUniformLocation: (program, name) => name,
    uniform1i: (location, unit) => units.push([location, unit]),
    useProgram() {},
    drawArrays() {},
    fenceSync: () => ({ checks: 0 }),
    flush() {},
    clientWaitSync: sync => (++sync.checks < 2 ? gl.TIMEOUT_EXPIRED : 0),
    deleteSync() {},
    deleteProgram() {},
    deleteShader() {},
  };
  return gl;
}

function runInPage(script, { linkFails = false } = {}) {
  const units = [];
  const gl = fakeContext(units, linkFails);
  class HTMLCanvasElement {
    getContext() {
      return gl;
    }
  }
  return new Promise(resolve => {
    let now = 0;
    const page = {
      setTimeout: callback => callback(),
      performance: { now: () => (now += 5) },
      navigator: { userAgent: 'test' },
      HTMLCanvasElement,
      document: { createElement: () => new HTMLCanvasElement() },
      MessageChannel: class {
        constructor() {
          this.port1 = {};
          this.port2 = { postMessage: () => Promise.resolve().then(() => this.port1.onmessage()) };
        }
      },
      fetch: (address, { body }) => resolve({ address, report: JSON.parse(body), gl, units, page }),
      Date,
      JSON,
      Math,
      Set,
      String,
      Error,
      Promise,
      RegExp,
    };
    vm.runInNewContext(script, page);
  });
}

test('the page script prices every program each round, alone, and posts medians', async () => {
  const programs = [
    { label: 'one', vertex: '#version 300 es\nvoid main(){}', fragment: '#version 300 es\nvoid main(){}' },
    { label: 'two', vertex: '#version 300 es\nvoid main(){}', fragment: '#version 300 es\nvoid main(){}' },
  ];
  const { address, report, gl, units } = await runInPage(pricerScript({ programs, rounds: 3, settleMs: 0, reportAddress: '/r' }));
  assert.equal(address, '/r');
  assert.equal(report.rounds, 3);
  assert.deepEqual(
    report.programs.map(price => [price.label, price.linkMs.length, price.drawMs.length]),
    [
      ['one', 3, 3],
      ['two', 3, 3],
    ],
  );
  for (const price of report.programs) {
    assert.ok(price.medianLinkMs > 0 && price.medianDrawMs > 0);
    assert.equal(price.error, undefined);
  }
  // one salt a round: each round's sources share it, and no two rounds do
  const salts = new Set(gl.sources.map(text => /main_(\w+)/.exec(text)[1]));
  assert.equal(salts.size, 3);
  // three samplers (one of them an array of two) on three distinct units, per program and round
  assert.deepEqual(units.slice(0, 3), [
    ['map', 0],
    ['shadows[0]', 1],
    ['shadows[1]', 2],
  ]);
});

test('a program that does not link is reported with its log and no draw', async () => {
  const programs = [{ label: 'bad', vertex: 'void main(){}', fragment: 'void main(){}' }];
  const { report } = await runInPage(pricerScript({ programs, rounds: 1, settleMs: 0 }), { linkFails: true });
  assert.equal(report.programs[0].error, 'broken');
  assert.deepEqual(report.programs[0].drawMs, []);
  assert.equal(report.programs[0].medianDrawMs, null);
});

test('an exclusive pricing refuses the page canvases a WebGL context but not a 2D one', async () => {
  const programs = [{ label: 'one', vertex: 'void main(){}', fragment: 'void main(){}' }];
  const { report, page } = await runInPage(pricerScript({ programs, rounds: 1, settleMs: 0 }));
  assert.equal(report.exclusive, true);
  const theirs = new page.HTMLCanvasElement();
  assert.equal(theirs.getContext('webgl2'), null);
  assert.notEqual(theirs.getContext('2d'), null);
});

test('an entry priced alone gets a salt of its own each round', async () => {
  const fresh = '#version 300 es\nvoid main(){}';
  const programs = [
    { label: 'shared', vertex: fresh, fragment: fresh },
    { label: 'apart', vertex: fresh, fragment: fresh, alone: true },
  ];
  const { gl } = await runInPage(pricerScript({ programs, rounds: 2, settleMs: 0 }));
  const salts = gl.sources.map(text => /main_(\w+)/.exec(text)[1]);
  assert.equal(new Set(salts).size, 4);
});
