'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  parseSceneSpec,
  parseWatchArgs,
  routeForScene,
  readyPageForSceneInPage,
  readProblemsInPage,
  startSceneByQueryInPage,
} = require('./scene-run.cjs');
const { parseSceneBatchArgs, defaultBatchBeats } = require('./scene-batch.cjs');

test('parseSceneSpec splits scene ids and sorts beat times', () => {
  assert.deepEqual(parseSceneSpec('intro'), { id: 'intro', times: null });
  assert.deepEqual(parseSceneSpec('duel:18,4.5,12'), { id: 'duel', times: [4.5, 12, 18] });
  assert.deepEqual(parseSceneSpec('council@20,5'), { id: 'council', times: [5, 20] });
});

test('parseWatchArgs and parseSceneBatchArgs decode CLI flags cleanly', () => {
  assert.deepEqual(parseWatchArgs(['--step=4', '--cols=3', '--group=opening', '--from=1', '--to=30', '--part=2/3', 'harbour', 'bridge']), {
    step: 4,
    columns: 3,
    group: 'opening',
    from: 1,
    until: 30,
    part: 2,
    parts: 3,
    fast: false,
    repeat: 1,
    ids: ['harbour', 'bridge'],
  });
  assert.equal(parseWatchArgs(['--fast']).fast, true);
  assert.equal(parseWatchArgs(['--repeat=2']).repeat, 2);
  assert.deepEqual(parseSceneBatchArgs(['--fast', '--sheet=custom', '--upright', '--hud', 'harbour:5,12']), {
    phone: true,
    upright: true,
    showHud: true,
    fastSeek: true,
    saveStillsFlag: false,
    makeSheet: true,
    sheetName: 'custom.jpg',
    specs: ['harbour:5,12'],
  });
  assert.deepEqual(defaultBatchBeats(100), [28, 68]);
  assert.equal(
    routeForScene({ id: 'a', space: 'south', group: 'later:2' }, s => (s.space === 'south' ? 'town/south' : '')),
    'town/south',
  );
  assert.equal(routeForScene({ id: 'a' }), '');
});

test('page-side scene helpers talk strictly to window[debug]', () => {
  const prevWindow = global.window;
  const prevDoc = global.document;
  try {
    let started = null;
    let cleared = 0;
    const perfBox = { hidden: false };
    global.document = { getElementById: id => (id === 'perf' ? perfBox : null) };
    global.window = {
      WORLD: {
        scenes: [
          { id: 'harbour', label: 'Arrival at Harbour' },
          { id: 'bridge', label: 'Battle on the Bridge' },
        ],
        state: { debug: true, measuring: true },
        clearLog: () => cleared++,
        findScene(query) {
          return (
            this.scenes.find(scene => scene.id === query || scene.label === query) || this.scenes.find(scene => scene.label.includes(query))
          );
        },
        startScene(query) {
          started = this.findScene(query).id;
        },
        log: () => [
          { kind: 'note', text: 'skip me' },
          { kind: 'warn', n: 2, text: 'slow shader' },
          { kind: 'error', text: 'missing mesh' },
        ],
      },
    };
    readyPageForSceneInPage({ debug: 'WORLD', keepHud: false, clearMeasuring: true });
    assert.equal(cleared, 1);
    assert.equal(global.window.WORLD.state.debug, false);
    assert.equal(global.window.WORLD.state.measuring, false);
    assert.equal(perfBox.hidden, true);

    startSceneByQueryInPage({ debug: 'WORLD', query: 'Bridge' });
    assert.equal(started, 'bridge');

    assert.deepEqual(readProblemsInPage({ debug: 'WORLD' }), [
      { kind: 'warn', n: 2, text: 'slow shader' },
      { kind: 'error', n: 1, text: 'missing mesh' },
    ]);
  } finally {
    global.window = prevWindow;
    global.document = prevDoc;
  }
});
