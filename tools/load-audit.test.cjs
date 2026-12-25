'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  NETWORK_PROFILES,
  findEventBySetInPage,
  formatColdSetReport,
  formatShapeSummary,
  parseColdSetArgs,
  parseShapeArgs,
  readShapeTimeInPage,
  waitSceneActiveInPage,
} = require('./load-audit.cjs');

test('parseShapeArgs and formatShapeSummary handle rounds, routes, and min summaries', () => {
  assert.deepEqual(parseShapeArgs(['3', 'location/valley', 'location/coast']), {
    rounds: 3,
    paths: ['location/valley', 'location/coast'],
  });
  assert.deepEqual(parseShapeArgs([]), { rounds: 1, paths: [''] });
  assert.equal(
    formatShapeSummary('location/valley', { shape: [425, 410], ready: [850, 830] }),
    'location/valley shaping: least 410 of 425 410 | ready: least 830 of 850 830',
  );
});

test('parseColdSetArgs, NETWORK_PROFILES, and formatColdSetReport format wire totals accurately', () => {
  assert.deepEqual(parseColdSetArgs(['location/harbour', 'fast4g', 'market', 'oasis']), {
    address: 'location/harbour',
    profile: 'fast4g',
    sets: ['market', 'oasis'],
  });
  assert.equal(NETWORK_PROFILES.none, null);
  assert.equal(NETWORK_PROFILES.fast4g.latency, 165);
  assert.equal(NETWORK_PROFILES.slow4g.latency, 562.5);

  const report = formatColdSetReport('market', 'market_scene', 'fast4g', true, 1.45, [
    { url: 'set-a.js', start: 10, end: 10.6, bytes: 30000 },
    { url: 'style.css', start: 10.1, end: 10.2, bytes: 500 },
    { url: 'set-b.js', start: 10.2, end: 11.1, bytes: 18200 },
  ]);
  assert.equal(report.bytes, 48200);
  assert.equal(report.headline, 'market (scene market_scene, fast4g): began 1.45 s after the start; scripts 48200 B on the wire');
  assert.deepEqual(report.rows, ['set-a.js 30000 B, done at 0.60 s', 'set-b.js 18200 B, done at 1.10 s']);
});

test('load-audit in-page helpers talk strictly through window[debug]', () => {
  const lt = [
    ['Boot', 110],
    ['Shaping terrain', 395],
  ];
  lt.ready = 805.4;
  globalThis.window = {
    APP: {
      loadTimes: lt,
      scenes: [{ id: 'market_scene', set: 'market' }],
      director: { ev: { id: 'market_scene' } },
    },
  };
  try {
    assert.deepEqual(readShapeTimeInPage({ debug: 'APP' }), { shape: 395, ready: 805 });
    assert.equal(findEventBySetInPage({ debug: 'APP', setId: 'market' }), 'market_scene');
    assert.equal(waitSceneActiveInPage({ debug: 'APP', id: 'market_scene' }), true);
    assert.equal(waitSceneActiveInPage({ debug: 'APP', id: 'other' }), false);
  } finally {
    delete globalThis.window;
  }
});
