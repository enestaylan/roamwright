'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { parseSceneBenchArgs } = require('./scene-bench.cjs');

test('parseSceneBenchArgs reads each scene with its moments in order of time', () => {
  assert.deepEqual(parseSceneBenchArgs(['bridge:24,8', 'harbour:15']), [
    { id: 'bridge', beats: [8, 24] },
    { id: 'harbour', beats: [15] },
  ]);
});
