'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  formatLoadLine,
  formatMemoryLine,
  formatPerfRow,
  formatVisitMemoryLine,
  measureOpeningPartsInPage,
  parseQuietBenchArgs,
  readGpuRendererInPage,
  readLoadTimesInPage,
  readVisitMemoryInPage,
  runPerfTestInPage,
} = require('./quiet-bench.cjs');

test('parseQuietBenchArgs and quiet-bench formatters produce stable output lines', () => {
  assert.deepEqual(parseQuietBenchArgs(['site/']), {
    subpath: 'site/',
    quality: 'high',
    memoryOnly: false,
    visit: false,
    profile: false,
    snapshot: false,
    twice: false,
  });
  assert.deepEqual(parseQuietBenchArgs([]), {
    subpath: '',
    quality: 'high',
    memoryOnly: false,
    visit: false,
    profile: false,
    snapshot: false,
    twice: false,
  });
  assert.deepEqual(
    parseQuietBenchArgs(['malazan/', '--quality=medium', '--memory-only', '--visit', '--profile', '--snapshot', '--twice']),
    {
      subpath: 'malazan/',
      quality: 'medium',
      memoryOnly: true,
      visit: true,
      profile: true,
      snapshot: true,
      twice: true,
    },
  );

  const loadLine = formatLoadLine('valley', 'first', {
    steps: [
      ['Boot', 120],
      ['Shaping terrain', 410],
      ['Preparing shaders', 300],
    ],
    ready: 830,
  });
  assert.equal(loadLine, 'load valley first: ready 830 ms, 710 ms of steps after 120 ms; [120,410,300]');

  const memLine = formatMemoryLine('valley', { usedSize: 35e6, embedderHeapUsedSize: 12e6, backingStorageSize: 80e6 }, 44e6);
  assert.equal(memLine, 'memory valley: heap 35 MB (objects), embedder 12 MB, backing 80 MB, performance.memory 44 MB');

  assert.equal(
    formatPerfRow({ ms: 9.4, cpu: 3.2, calls: 142, tris: 410000, view: 'harbour' }),
    '   9.4 ms  cpu   3.2  calls  142  tris   410000  harbour',
  );
});

test('quiet-bench in-page helpers talk strictly through window[debug]', async () => {
  let held = false;
  let benched = 0;
  const lt = [
    ['Boot', 50],
    ['Ground', 150],
  ];
  lt.ready = 200;
  const perfRows = [{ ms: 8.1, cpu: 2.1, calls: 90, tris: 100000, view: 'opening' }];
  perfRows.size = '3456x2234';
  globalThis.window = {
    APP: {
      loadTimes: lt,
      state: { quality: 'high', mode: 'play' },
      env: { flow: true, time: 0.5 },
      renderer: {
        getContext: () => ({
          getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 0x9246 }),
          getParameter: p => (p === 0x9246 ? 'Mock GPU' : null),
        }),
      },
      holdQuality(flag) {
        held = flag;
      },
      async bench() {
        benched++;
      },
      async perfTest() {
        return perfRows;
      },
      async stageTimes() {
        return { whole: 8.1, shadows: 1.2 };
      },
    },
  };
  try {
    assert.deepEqual(readLoadTimesInPage({ debug: 'APP' }), { steps: [...lt], ready: 200 });
    assert.equal(readGpuRendererInPage({ debug: 'APP' }), 'Mock GPU');
    assert.deepEqual(await runPerfTestInPage({ debug: 'APP' }), {
      size: '3456x2234',
      quality: 'high',
      rows: [{ ms: 8.1, cpu: 2.1, calls: 90, tris: 100000, view: 'opening' }],
    });
    const parts = await measureOpeningPartsInPage({ debug: 'APP', hour: 0.715, warmupRounds: 1 });
    assert.equal(held, true);
    assert.equal(benched, 1);
    assert.equal(globalThis.window.APP.env.flow, false);
    assert.equal(globalThis.window.APP.env.time, 0.715);
    assert.equal(globalThis.window.APP.state.mode, 'inspect');
    assert.deepEqual(parts, { whole: 8.1, shadows: 1.2 });
  } finally {
    delete globalThis.window;
  }
});

test('visit memory reads exact page figures and formats them without rounding the HUD data', () => {
  globalThis.window = {
    TEST: {
      memory: () => ({ script: 10, meshes: 20, textures: 30, targets: 40 }),
      renderer: { info: { memory: { geometries: 5, textures: 6 } } },
    },
  };
  try {
    const figures = readVisitMemoryInPage({ debug: 'TEST' });
    assert.deepEqual(figures, {
      hud: { script: 10, meshes: 20, textures: 30, targets: 40 },
      performance: undefined,
      geometries: 5,
      textures: 6,
    });
    const line = formatVisitMemoryLine('one set', { usedSize: 1000000, backingStorageSize: 2000000 }, figures);
    assert.match(line, /memory visit one set: heap 1\.0 MB, backing 2\.0 MB/);
    assert.match(line, /"meshes":20/);
    assert.match(line, /renderer geometries 5, textures 6/);
  } finally {
    delete globalThis.window;
  }
});
