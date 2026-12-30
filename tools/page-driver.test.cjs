'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { coresOf, fewOf, withFewCores } = require('./few-cores.cjs');
const { createPageDriver, installCuts } = require('./page-driver.cjs');

// A stand-in for Playwright and for the headless shell, named outright through the driver's environment variables.
function standIn() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'page-driver-'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"playwright","main":"index.js"}');
  fs.writeFileSync(
    path.join(dir, 'index.js'),
    `const pages = [];
     exports.pages = pages;
     exports.chromium = { launch: async options => ({ options, close: async () => 'closed', newContext: async () => ({ on() {} }),
       newPage: async () => { const page = { handlers: {}, on(name, f) { this.handlers[name] = f; }, evaluate: async (f, a) => page.answer(a) }; pages.push(page); return page; } }) };`,
  );
  return dir;
}

test('the driver takes what its world`s environment names, and its defaults otherwise', () => {
  const dir = standIn();
  Object.assign(process.env, { TESTWORLD_PW: dir, TESTWORLD_SHELL: '/a/shell', TESTWORLD_MOST_S: '5' });
  const plain = createPageDriver({ env: 'TESTWORLD', base: 'http://localhost:9000/', out: '/tmp/out' });
  assert.equal(plain.shell, '/a/shell');
  assert.equal(plain.BASE, 'http://localhost:9000/');
  assert.equal(plain.OUT, '/tmp/out');
  assert.equal(plain.debug, 'APP');
  assert.equal(plain.contract, 'ROAMWRIGHT');
  assert.ok(plain.GPU.args.includes('--mute-audio'));
  Object.assign(process.env, { TESTWORLD_BASE: 'http://localhost:7/', TESTWORLD_OUT: '/elsewhere' });
  const named = createPageDriver({ env: 'TESTWORLD' });
  assert.equal(named.BASE, 'http://localhost:7/');
  assert.equal(named.OUT, '/elsewhere');
  for (const name of ['PW', 'SHELL', 'MOST_S', 'BASE', 'OUT']) delete process.env['TESTWORLD_' + name];
});

test('the limit of a run begins with its first browser, not while its tool waits for a turn', () => {
  const script = `const driver = require(${JSON.stringify(path.join(__dirname, 'page-driver.cjs'))}).createPageDriver({ env: 'TIMEDWORLD' });
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    wait(1500).then(async () => { console.log('waited'); await driver.chromium.launch({}); await wait(60000); });`;
  const run = spawnSync(process.execPath, ['-e', script], {
    encoding: 'utf8',
    env: { ...process.env, TIMEDWORLD_PW: standIn(), TIMEDWORLD_SHELL: '/a/shell', TIMEDWORLD_MOST_S: '1' },
  });
  assert.equal(run.status, 3, run.stderr);
  assert.match(run.stdout, /waited/);
  assert.match(run.stderr, /the run passed 1 s and was stopped \(TIMEDWORLD_MOST_S sets the limit\)/);
});

test('without Playwright the driver says what to set, and without a shell it leaves that to Playwright', () => {
  // A home folder with neither npx's cache nor a headless shell in it: the machine the tests run on has both.
  const home = process.env.HOME,
    empty = fs.mkdtempSync(path.join(os.tmpdir(), 'page-driver-home-'));
  process.env.HOME = empty;
  try {
    assert.throws(() => createPageDriver({ env: 'NOWHERE', playwright: ['/no/such/place'] }), /No Playwright found.*NOWHERE_PW/);
    process.env.NOWHERE_PW = standIn();
    assert.equal(createPageDriver({ env: 'NOWHERE' }).shell, undefined, 'then Playwright starts the one it installed');
  } finally {
    process.env.HOME = home;
    delete process.env.NOWHERE_PW;
  }
});

test('the page`s own log is printed when the browser closes: errors, warnings and performance notes, and a line of totals', async () => {
  const dir = standIn();
  Object.assign(process.env, { LOGWORLD_PW: dir, LOGWORLD_SHELL: '/a/shell' });
  const driver = createPageDriver({ env: 'LOGWORLD', debug: 'WORLD', contract: 'CONTRACT', skipNotes: 'visit:' });
  const browser = await driver.chromium.launch({});
  const page = await browser.newPage();
  let asked = null;
  page.answer = ([name, since, skip]) => {
    asked = { name, skip, since };
    return [
      { t: since, kind: 'error', text: 'a shader failed', n: 2, ctx: 'at the harbour' },
      { t: since, kind: 'perf', text: 'a long frame' },
      { t: since, kind: 'note', text: 'a plain note' },
    ];
  };
  const lines = [],
    log = console.log;
  console.log = (...parts) => lines.push(parts.join(' '));
  try {
    page.handlers.console({ text: () => 'WebGL: INVALID_OPERATION', type: () => 'warning' });
    page.handlers.console({ text: () => 'WebGL: INVALID_OPERATION', type: () => 'warning' });
    page.handlers.console({ text: () => 'an ordinary line', type: () => 'log' });
    assert.equal(await browser.close(), 'closed');
  } finally {
    console.log = log;
  }
  assert.deepEqual(asked.name, 'CONTRACT');
  assert.equal(asked.skip, 'visit:');
  assert.deepEqual(lines, [
    'GL warning WebGL: INVALID_OPERATION',
    'LOG error 2 x a shader failed  [at the harbour]',
    'LOG perf a long frame',
    'LOG: 1 errors, 0 warnings, 1 performance problems in this run',
  ]);
  for (const name of ['PW', 'SHELL']) delete process.env['LOGWORLD_' + name];
});

test('a cut is written into the fragment shaders that hold its text, with a switch of its own', () => {
  const sources = [];
  class FakeContext {
    getShaderParameter(shader) {
      return shader.type;
    }
    shaderSource(shader, source) {
      sources.push(source);
    }
  }
  FakeContext.prototype.SHADER_TYPE = 1;
  FakeContext.prototype.FRAGMENT_SHADER = 'fragment';
  const before = { WebGL2RenderingContext: global.WebGL2RenderingContext, window: global.window };
  global.WebGL2RenderingContext = FakeContext;
  global.window = {};
  try {
    installCuts([['uGround', 'void main', 'if (CUT) discard;']]);
    const gl = new FakeContext();
    gl.shaderSource({ type: 'fragment' }, '#version 300 es\nuniform float uGround;\nvoid main() {}');
    gl.shaderSource({ type: 'fragment' }, '#version 300 es\nvoid main() {}');
    gl.shaderSource({ type: 'vertex' }, 'uniform float uGround;\nvoid main() {}');
    assert.equal(
      sources[0],
      '#version 300 es\nuniform highp float uFrameCut0;\nuniform float uGround;\nif ((uFrameCut0 > 0.5)) discard;\nvoid main() {}',
    );
    assert.equal(sources[1], '#version 300 es\nvoid main() {}');
    assert.equal(sources[2], 'uniform float uGround;\nvoid main() {}');
    assert.deepEqual(global.window.cutsMade, [1]);
  } finally {
    global.WebGL2RenderingContext = before.WebGL2RenderingContext;
    global.window = before.window;
  }
});

test('enter navigates, waits for the title screen, clicks start, and waits for play mode', async () => {
  const dir = standIn();
  Object.assign(process.env, { ENTERWORLD_PW: dir, ENTERWORLD_SHELL: '/a/shell' });
  const driver = createPageDriver({ env: 'ENTERWORLD', debug: 'WORLD', contract: 'CONTRACT', base: 'http://localhost:8765/' });
  const calls = [];
  let mode = 'title',
    clicked = false;
  const fakeWindow = {
    CONTRACT: {
      state: {
        get mode() {
          return mode;
        },
      },
    },
  };
  const fakeDocument = {
    body: { classList: { contains: () => false } },
    getElementById(id) {
      if (id === 't-enter') return { hidden: false };
      if (id === 'start')
        return {
          disabled: false,
          click() {
            clicked = true;
            mode = 'play';
          },
        };
      return null;
    },
  };
  const page = {
    async goto(url, opts) {
      calls.push(['goto', url, opts]);
    },
    async waitForFunction(fn, arg, opts) {
      calls.push(['wait', opts]);
      const prevW = global.window,
        prevD = global.document;
      global.window = fakeWindow;
      global.document = fakeDocument;
      try {
        assert.equal(fn(arg), true);
      } finally {
        global.window = prevW;
        global.document = prevD;
      }
    },
    async evaluate(fn, arg) {
      calls.push(['eval']);
      const prevW = global.window,
        prevD = global.document;
      global.window = fakeWindow;
      global.document = fakeDocument;
      try {
        return fn(arg);
      } finally {
        global.window = prevW;
        global.document = prevD;
      }
    },
  };
  await driver.enter(page, 'http://localhost:8765/?v=1', { titledMs: 5000, readyMs: 9000 });
  assert.equal(clicked, true);
  assert.equal(calls[0][0], 'goto');
  assert.deepEqual(calls[0][2], { waitUntil: 'domcontentloaded' });
  assert.deepEqual(calls[1][1], { timeout: 5000 });
  assert.deepEqual(calls[3][1], { timeout: 9000 });

  // Direct route URLs and routeUrl formatting
  assert.match(driver.routeUrl('location/town'), /^http:\/\/localhost:8765\/\?r=location\/town&v=\d+$/);
  assert.equal(driver.routeUrl('', { bust: false }), 'http://localhost:8765/');
  assert.equal(driver.routeUrl('harbour', { bust: false, extra: 'mute' }), 'http://localhost:8765/?r=harbour&mute');

  // applyStorage prefixes keys with storagePrefix
  const initCalls = [];
  await driver.applyStorage(
    {
      async addInitScript(fn, arg) {
        initCalls.push(arg);
      },
    },
    { quality: 'high', muted: '1' },
  );
  assert.deepEqual(initCalls, [
    [
      ['enterworld:quality', 'high'],
      ['enterworld:muted', '1'],
    ],
  ]);

  driver.longRun(1e6);
  for (const name of ['PW', 'SHELL']) delete process.env['ENTERWORLD_' + name];
});

test('a visit has a context of its own, remembers what it is told, and says the errors of its page', async t => {
  const said = [],
    did = [];
  t.mock.method(console, 'log', (...words) => said.push(words.join(' ')));
  Object.assign(process.env, { VISITWORLD_PW: standIn(), VISITWORLD_SHELL: '/a/shell' });
  const driver = createPageDriver({ env: 'VISITWORLD', base: 'http://localhost:9000/' });
  for (const name of ['PW', 'SHELL']) delete process.env['VISITWORLD_' + name];
  const page = {
      on: (name, call) => (page[name] = call),
      goto: async url => did.push(url.replace(/v=.*/, 'v')),
      waitForFunction: async () => {},
      evaluate: async () => {},
    },
    context = { addInitScript: async (_, pairs) => did.push(pairs), newPage: async () => page },
    browser = { newContext: async options => (did.push(options), context) };
  const visit = await driver.openWorld(browser, { address: 'location/mill', prepare: async (...held) => did.push(held.length) });
  assert.deepEqual(visit, { context, page });
  assert.deepEqual(did, [
    { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
    [
      ['visitworld:quality', 'high'],
      ['visitworld:muted', '1'],
    ],
    2,
    'http://localhost:9000/?r=location/mill&v',
  ]);
  page.pageerror(new Error('no such stone'));
  assert.deepEqual(said, ['PAGE ERROR no such stone']);
});

test('a look builds its pages with three of ten cores or four of fifteen, and a run told of none with them all', async () => {
  assert.deepEqual([4, 10, 15].map(fewOf), [2, 3, 4]);
  const told = async word => {
    const said = [],
      open = async () => ({ addInitScript: async (_, cores) => said.push(cores) }),
      browser = withFewCores({ newContext: open, newPage: open }, coresOf(word, 10));
    await browser.newContext();
    await browser.newPage();
    return said;
  };
  assert.deepEqual(await told('few'), [3, 3]);
  assert.deepEqual(await told('5'), [5, 5]);
  for (const word of ['all', '', undefined]) assert.deepEqual(await told(word), []);
});
