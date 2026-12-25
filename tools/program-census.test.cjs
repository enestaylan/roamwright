'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadRenewShaders } = require('./shader-renewal.cjs');

let renewShaders;
test.before(async () => {
  renewShaders = await loadRenewShaders();
});
const { observePrograms } = require('./program-census.cjs');
const { reportProgramCensus } = require('./program-census-report.cjs');

// Runs `observePrograms` from its own source string with page globals only so any accidental closure capture throws here.
const pageScript = observePrograms.toString();
const RENEWED = '#version 300 es\n#define main main_6\nvoid main(){}\n#undef main\nvoid main() { main_6(); }\n';

class Watcher {
  constructor(visit) {
    this.visit = visit;
  }
  observe() {}
}

function stubPage({ renewFirst = false, eager = 0, pricePrograms = false } = {}) {
  const store = new Map(),
    listeners = {},
    watchers = [],
    compiled = [],
    Watching = class extends Watcher {
      observe() {
        watchers.push(this.visit);
      }
    };
  let label = null;
  class Context {
    createShader() {
      return {};
    }
    compileShader() {}
    shaderSource() {}
    attachShader() {}
    linkProgram() {}
    useProgram() {}
    getProgramParameter() {
      return true;
    }
    getProgramInfoLog() {}
    getShaderInfoLog() {}
    getShaderParameter() {}
    getActiveUniform() {}
    getActiveAttrib() {}
    getUniformLocation() {}
    getAttribLocation() {}
    getError() {}
    getSyncParameter() {}
    clientWaitSync() {
      return this.CONDITION_SATISFIED;
    }
    fenceSync() {
      return {};
    }
    flush() {}
    deleteSync() {}
    drawArrays() {
      busyDraws?.();
    }
    drawElements() {
      busyDraws?.();
    }
    getParameter(name) {
      return name === this.FRAMEBUFFER_BINDING ? drawnInto : null;
    }
  }
  Context.prototype.FRAMEBUFFER_BINDING = 0x8ca6;
  Context.prototype.VERTEX_SHADER = 0x8b31;
  Context.prototype.FRAGMENT_SHADER = 0x8b30;
  Context.prototype.SYNC_GPU_COMMANDS_COMPLETE = 0x9117;
  Context.prototype.TIMEOUT_EXPIRED = 0x911b;
  Context.prototype.CONDITION_SATISFIED = 0x911c;
  let busyDraws = null,
    drawnInto = null,
    inside = null;
  class Legacy extends Context {}
  const document = {
    getElementById: id => (id === 'load' && label !== null ? { hidden: label.hidden } : null),
    querySelector: () => ({ textContent: label?.text ?? '' }),
    addEventListener: (name, run) => (listeners[name] = run),
  };
  const window = { WebGL2RenderingContext: Context, WebGLRenderingContext: Legacy };
  const run = (script, given, ...names) => new Function(...names, script)(...names.map(name => given[name]));
  const timers = { setTimeout: [], setInterval: [] };
  const later = kind => (visit, ms) => {
    timers[kind].push({ visit, ms });
    return timers[kind].length;
  };
  const pageGlobals = {
    window,
    document,
    localStorage: { setItem: (key, value) => store.set(key, value) },
    MutationObserver: Watching,
    globalThis,
    setTimeout: later('setTimeout'),
    setInterval: later('setInterval'),
    clearTimeout: () => {},
    clearInterval: () => (timers.setInterval.length = 0),
  };
  const pageNames = [
    'window',
    'document',
    'localStorage',
    'MutationObserver',
    'setTimeout',
    'setInterval',
    'clearTimeout',
    'clearInterval',
  ];
  const scripts = {
    renew: () => run(renewShaders.toString() + '; renewShaders({ salt: 6 });', pageGlobals, 'window', 'globalThis'),
    census: () =>
      new Function(
        ...pageNames,
        'eager',
        'pricePrograms',
        pageScript + '; observePrograms({ eager, pricePrograms, debugName: "WORLD", storagePrefix: "world" });',
      )(...pageNames.map(name => pageGlobals[name]), eager, pricePrograms),
  };
  const page = {
    gl: new Context(),
    window,
    timers,
    game({ ready = true } = {}) {
      const drawn = [],
        material = { type: 'ShaderMaterial' },
        entries = new WeakMap();
      const properties = {
        get: m => entries.get(m) || entries.set(m, {}).get(m),
      };
      properties.get(material).programs = new Map([['key', { program: 'gl-program-1' }]]);
      const loadTimes = [];
      loadTimes.ready = ready ? 900 : 0;
      window.WORLD = {
        renderer: {
          renderBufferDirect(camera, scene, geometry, skin, object) {
            drawn.push(object.type);
            inside?.();
          },
          compile(handed, camera, lit) {
            const materials = [];
            handed.traverse(object => materials.push(object.material));
            compiled.push({ materials, camera, lit });
          },
          info: {
            programs: [{ program: 'gl-program-1', id: 7, name: '', type: 'ShaderMaterial', usedTimes: 1, cacheKey: '0,1,highp' }],
          },
          properties,
        },
        scene: {
          traverse: visit => visit({ isMesh: true, type: 'Mesh', name: 'ground', material }),
        },
        loadTimes,
        post: {},
        state: { mode: ready ? 'play' : 'loading' },
      };
      return drawn;
    },
    tick: () => {
      timers.setTimeout.splice(0).forEach(timer => timer.visit());
      timers.setInterval.forEach(timer => timer.visit());
      return compiled.splice(0);
    },
    ticking: () => timers.setInterval.length > 0,
    setBar(text, hidden = false) {
      label = text === null ? null : { text, hidden };
      for (const visit of watchers) visit();
    },
    insideRender(draw) {
      inside = draw;
    },
    driverBehind(ms, into) {
      busyDraws = ms
        ? () => {
            const until = performance.now() + ms;
            while (performance.now() < until);
          }
        : null;
      drawnInto = into;
    },
    loaded: () => listeners.DOMContentLoaded?.(),
    muted: () => store.get('world:muted'),
  };
  if (renewFirst) {
    scripts.renew();
    scripts.census();
  } else {
    scripts.census();
    scripts.renew();
  }
  return page;
}

test('the census installs in a page with no loading bar yet and follows a link to its first draw', () => {
  const page = stubPage({ renewFirst: false, pricePrograms: true }),
    gl = page.gl,
    shader = {},
    program = 'gl-program-1';
  assert.equal(page.muted(), '1');
  gl.shaderSource(shader, '#version 300 es\nvoid main(){}');
  gl.attachShader(program, shader);
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.getProgramParameter(program, 0x91b1);
  gl.drawArrays(0, 0, 3);
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.clientWaitSync(sync, 0, 0);
  const drawn = page.game();
  page.window.WORLD.renderer.renderBufferDirect({}, {}, {}, { type: 'MeshBasicMaterial' }, { type: 'Mesh', name: 'ground' });
  assert.deepEqual(drawn, ['Mesh']);
  const census = page.window.programCensus();
  assert.deepEqual(census.steps, []);
  assert.deepEqual(census.barTimes, { began: {}, ended: {} });
  assert.equal(census.questions.length, 1);
  assert.equal(census.questions[0].name, 'getProgramParameter');
  assert.equal(census.questions[0].step, 'outside the bar');
  assert.ok(census.programs[0].drawnAt > 0);
  assert.ok(census.programs[0].firstDrawMs >= 0, 'the first draw prices the native pipeline');
  assert.equal(census.programs[0].firstDrawMs, census.programs[0].fenceMs, 'a one-program fence prices only that program');
  assert.deepEqual(page.window.programTwins(census.programs, 4), [null]);
  assert.deepEqual(page.window.programTwins([], 4), []);
});

test('the census names each program’s link completion and first-use queries', () => {
  const page = stubPage(),
    { gl } = page,
    program = 'gl-program-1';
  gl.linkProgram(program);
  gl.getUniformLocation(program, 'uBeforeReady');
  gl.getProgramParameter(program, 0x91b1);
  gl.getActiveUniform(program, 0);
  gl.getAttribLocation(program, 'position');
  page.game();
  const census = page.window.programCensus(),
    entry = census.programs[0];
  assert.ok(entry.readyAt > 0);
  assert.equal(entry.completionPolls, 1);
  assert.equal(entry.queryCount, 4);
  assert.equal(entry.useQueryCount, 3);
  assert.equal(entry.firstQueryName, 'getUniformLocation');
  assert.equal(entry.firstQueryReady, false);
  assert.equal(entry.firstUseQueryName, 'getUniformLocation');
  assert.equal(entry.firstUseQueryReady, false);
  assert.deepEqual(
    census.questions.map(question => question.readyBefore),
    [false, false, true, true],
  );
  assert.ok(entry.queryMs >= entry.useQueryMs);
  assert.ok(entry.firstQueryMs >= 0);
  assert.ok(entry.firstUseQueryAt >= entry.firstQueryAt);
});

test('a batched fence prices its group without pretending to price each program', () => {
  const page = stubPage({ pricePrograms: true }),
    { gl } = page;
  for (const program of ['gl-program-1', 'gl-program-2']) {
    const shader = {};
    gl.shaderSource(shader, '#version 300 es\nvoid main(){}');
    gl.attachShader(program, shader);
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.drawArrays(0, 0, 3);
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  const until = performance.now() + 2;
  while (performance.now() < until);
  gl.clientWaitSync(sync, 0, 0);
  page.game();
  page.window.WORLD.renderer.info.programs.push({ program: 'gl-program-2', cacheKey: 'two' });
  const [first, second] = page.window.programCensus().programs;
  assert.ok(first.fenceMs >= 2);
  assert.equal(second.fenceMs, first.fenceMs);
  assert.equal(first.firstDrawMs, 0);
  assert.equal(second.firstDrawMs, 0);
});

test('the census reports each linked stage even when two programs share the vertex shader', () => {
  const page = stubPage();
  const { gl } = page;
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  gl.attachShader('gl-program-1', fragment);
  gl.attachShader('gl-program-1', vertex);
  gl.linkProgram('gl-program-1');
  gl.attachShader('gl-program-2', vertex);
  gl.linkProgram('gl-program-2');
  page.game();
  page.window.WORLD.renderer.info.programs.push({ program: 'gl-program-2', cacheKey: 'two' });
  const [both, shared] = page.window.programCensus().programs;
  assert.ok(both.fragmentCompileMs >= 0);
  assert.ok(both.vertexCompileMs >= 0);
  assert.equal(shared.vertexCompileMs, both.vertexCompileMs);
  assert.equal(shared.fragmentCompileMs, undefined);
});

test('the loading step is read from the bar each time a link or question needs it', () => {
  const page = stubPage(),
    gl = page.gl;
  page.setBar('2 of 6 · Raising coastal towns');
  gl.getProgramParameter({}, 0x91b1);
  page.setBar('6 of 6 · Preparing shaders');
  gl.getProgramParameter({}, 0x91b1);
  page.setBar(null);
  gl.getProgramParameter({}, 0x91b1);
  page.game();
  assert.deepEqual(
    page.window.programCensus().questions.map(q => q.step),
    ['2 of 6 · Raising coastal towns', '6 of 6 · Preparing shaders', 'outside the bar'],
  );
});

test('a stretch where the main thread cannot answer its timer is kept and attributed', () => {
  const page = stubPage(),
    gl = page.gl;
  page.game();
  page.setBar('6 of 6 · Preparing shaders');
  page.tick();
  page.driverBehind(20, {});
  gl.drawArrays(0, 0, 3);
  const until = performance.now() + 30;
  while (performance.now() < until);
  page.tick();
  page.driverBehind(0, null);
  const held = page.window.programCensus().busy;
  assert.equal(held.length, 1);
  assert.equal(held[0].step, '6 of 6 · Preparing shaders');
  assert.ok(held[0].ms >= 30, `${held[0].ms} ms held`);
  assert.ok(held[0].draws >= 20, `${held[0].draws} ms of it in draws`);
  page.tick();
  // kept, not replaced: a loaded machine's later tick may itself come late and add a stretch of its own after it
  assert.deepEqual(page.window.programCensus().busy[0], held[0]);
});

test('once loaded, loading bar steps are clocked from label to label', () => {
  const page = stubPage();
  page.loaded();
  page.setBar('1 of 6 · Shaping terrain');
  page.setBar('2 of 6 · Raising coastal towns');
  page.setBar('2 of 6 · Raising coastal towns');
  page.setBar(null);
  page.game();
  const { began, ended } = page.window.programCensus().barTimes;
  assert.deepEqual(Object.keys(began), ['1 of 6 · Shaping terrain', '2 of 6 · Raising coastal towns']);
  assert.deepEqual(Object.keys(ended), Object.keys(began));
  assert.ok(ended['1 of 6 · Shaping terrain'] <= began['2 of 6 · Raising coastal towns']);
  assert.ok(ended['2 of 6 · Raising coastal towns'] >= began['2 of 6 · Raising coastal towns']);
});

test('eager warming hands each material and mesh kind to the renderer once then stops when ready', () => {
  const page = stubPage({ eager: 50 });
  page.game({ ready: false });
  const mesh = material => ({ isMesh: true, type: 'Mesh', material, geometry: { attributes: {} } });
  let made = 0;
  const a = { type: 'ShaderMaterial', uuid: 'a' + made++ },
    b = { type: 'MeshStandardMaterial', uuid: 'b' + made++ };
  const objects = [mesh(a), mesh(a), mesh(b)];
  page.window.WORLD.scene.traverse = visit => objects.forEach(visit);
  assert.deepEqual(
    page.tick().map(h => h.materials),
    [[a, b]],
  );
  objects.push(mesh({ type: 'MeshStandardMaterial', uuid: 'c' + made++ }), mesh(b));
  assert.deepEqual(
    page.tick().map(h => h.materials),
    [[objects[3].material]],
  );
  assert.ok(page.ticking());
  page.window.WORLD.loadTimes.ready = 900;
  assert.deepEqual(page.tick(), []);
  assert.equal(page.ticking(), false);
});

test('an eager warming error is recorded in the census without crashing', () => {
  const page = stubPage({ eager: 50 });
  page.game({ ready: false });
  page.window.WORLD.renderer.compile = () => {
    throw new Error('no program for this');
  };
  page.window.WORLD.scene.traverse = visit => visit({ isMesh: true, material: {}, geometry: { attributes: {} } });
  page.tick();
  page.window.WORLD.loadTimes.ready = 900;
  assert.deepEqual(page.window.programCensus().eagerErrors, ['no program for this']);
});

test('slow draws record the bound framebuffer and current mesh', () => {
  const page = stubPage(),
    gl = page.gl,
    first = {},
    second = {};
  page.game();
  page.insideRender(() => gl.drawElements(0, 6, 0, 0));
  page.driverBehind(4, first);
  gl.useProgram({});
  page.window.WORLD.renderer.renderBufferDirect({}, {}, {}, { type: 'MeshBasicMaterial' }, { type: 'Mesh', name: 'wall' });
  page.insideRender(null);
  gl.drawArrays(0, 0, 3);
  gl.drawArrays(0, 0, 3);
  page.driverBehind(0, second);
  gl.drawArrays(0, 0, 3);
  const draws = page.window.programCensus().slowDraws;
  assert.equal(draws.length, 3);
  assert.deepEqual(
    draws.map(d => d.into),
    ['framebuffer 1', 'framebuffer 1', 'framebuffer 1'],
  );
  assert.ok(draws.every(d => d.ms >= 4));
  assert.deepEqual(
    draws.map(d => d.mesh),
    ['wall MeshBasicMaterial', null, null],
  );
});

for (const renewFirst of [false, true]) {
  test(`the census keeps the renewed shader source regardless of init-script order (renewFirst=${renewFirst})`, () => {
    const page = stubPage({ renewFirst }),
      gl = page.gl,
      shader = {};
    gl.shaderSource(shader, '#version 300 es\nvoid main(){}');
    gl.attachShader('gl-program-1', shader);
    page.game();
    assert.equal(globalThis.renewedShaderSource(shader), RENEWED);
    const [censused] = page.window.programCensus().programs;
    assert.equal(censused.lines.join('\n'), RENEWED);
    assert.deepEqual(censused.users, ['scene Mesh ground ShaderMaterial']);
  });
}

test('reportProgramCensus writes the draws waited for, the links by step, and the table of programs with their users and twins', () => {
  const lines = [];
  reportProgramCensus(
    {
      programs: [
        {
          order: 0,
          linkMs: 12,
          linkStep: 'Preparing shaders',
          draws: 4,
          materials: ['MeshStandardMaterial'],
          meshes: ['ground'],
          users: ['MeshStandardMaterial'],
          lines: ['#version 300 es', 'void main(){gl_Position=vec4(0.0);}'],
        },
      ],
      steps: [{ step: 'Preparing shaders', ms: 200 }],
      questions: [],
      frames: [],
      barTimes: { began: {}, ended: {} },
      arrival: { readyMs: 200 },
      slowDraws: [{ ms: 5.5, order: 0, into: '3840x2160', step: 'Preparing shaders', mesh: 'ground' }],
    },
    [],
    { twinLines: 5, log: line => lines.push(line) },
  );
  const text = lines.join('\n');
  assert.match(text, /the draws the page waited in \(2 ms or more\): 1, 5\.5 ms in all/);
  assert.match(text, /drawing ground/);
  assert.match(text, /1 programs/);
  assert.match(text, /"Preparing shaders": 1 linked \(12\.0 ms\)/);
  assert.ok(
    lines.some(line => line.includes('MeshStandardMaterial')),
    'the program is named by its user',
  );
  assert.equal(lines.at(-1), 'twins (differing in at most 5 lines): 0 of 0');
});
