'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseSceneBenchArgs } = require('./scene-bench.cjs');

test('parseSceneBenchArgs handles multi-scene specs and legacy single-scene arguments', () => {
  assert.deepEqual(parseSceneBenchArgs(['bridge:24,8', 'harbour:15']), {
    multiMode: true,
    quality: 'high',
    rounds: 5,
    specs: [
      { id: 'bridge', beats: [8, 24] },
      { id: 'harbour', beats: [15] },
    ],
    legacy: null,
  });

  assert.deepEqual(parseSceneBenchArgs(['town/south', 'bridge', '22', 'medium', '4']), {
    multiMode: false,
    quality: 'medium',
    rounds: 4,
    specs: [],
    legacy: { route: 'town/south', id: 'bridge', at: 22 },
  });

  assert.deepEqual(parseSceneBenchArgs(['', 'intro', '10']), {
    multiMode: false,
    quality: 'high',
    rounds: 6,
    specs: [],
    legacy: { route: '', id: 'intro', at: 10 },
  });
});
