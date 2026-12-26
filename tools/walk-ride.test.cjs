/** Moving over the ground: the legs a mode makes of a point or a path, and what is refused before a browser starts. */
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { legsOf, runWalkRide } = require('./walk-ride.cjs');

test('through a single point it goes out and back along x, twelve seconds each way, and a path is one leg', () => {
  assert.deepEqual(legsOf([[100, 5]], 10), [
    [[40, 5], [160, 5]],
    [[160, 5], [40, 5]],
  ]); // prettier-ignore
  const path = [[0, 0], [50, 0], [50, 80]]; // prettier-ignore
  assert.deepEqual(legsOf(path, 50), [path]);
});

test('a mode or a point there is not is told at once', async () => {
  await assert.rejects(runWalkRide({}, { mode: 'swim' }), /mode 'swim': walk, ride or fly/);
  await assert.rejects(runWalkRide({}, { at: '3;4,5' }), /'3;4,5': x,z/);
});
