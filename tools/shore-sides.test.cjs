'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { changedSides, compareSoundings, landSpots, sceneSpots } = require('./shore-sides.mjs');

test('the spots of a land and of a scene are where its people and cameras are', () => {
  const data = { places: { quay: { x: 100, z: 0 } }, roads: [{ id: 'coast', pts: [[0, 0], [50, 0]] }] }; // prettier-ignore
  const frames = [{ id: 'port', plan: { half: 30, depth: 40 }, world: (u, v) => [u, -v] }];
  const spots = landSpots(data, frames);
  assert.equal(spots.filter(s => s[2] === 'road coast').length, 3);
  assert.ok(spots.some(([x, z, what]) => what === 'harbour port' && x === -30 && z === 100));
  assert.ok(!landSpots(data, [{ ...frames[0], plan: { ...frames[0].plan, inland: true } }]).some(s => s[2].startsWith('harbour')));

  const at = { quay: { x: 100, z: 0 }, ship: { x: 500, z: 0 } };
  const scene = {
    id: 'landing',
    at: 'quay',
    cast: { sailor: { p: [1, 2] } },
    steps: [[4, 'move', 'sailor', 3, 4, 2], [6, 'anchor', 'ship'], [7, 'place', 'sailor', 5, 6]], // prettier-ignore
    cam: [[0, 10, 2, 20, 0, 1, 0]],
  };
  const seen = sceneSpots(scene, (event, key) => at[key ?? event.at]).map(s => s.slice(0, 2).join());
  assert.deepEqual(seen, ['100,0', '101,2', '103,4', '505,6', '110,20', '100,0']);
});

test('a spot that changes side is named, and a harbour that silts', () => {
  const before = [[0, 0, 'road a', 0.5], [1, 0, 'cast b', 2], [2, 0, 'harbour c', -5], [3, 0, 'camera d', -5]], // prettier-ignore
    after = [[0, 0, 'road a', -0.5], [1, 0, 'cast b', 0.3], [2, 0, 'harbour c', -3], [3, 0, 'camera d', -3]]; // prettier-ignore
  assert.deepEqual(
    changedSides(before, after).map(c => c.what),
    ['road a', 'harbour c'],
  );
  assert.equal(compareSoundings({ coast: before, isle: before }, { coast: after }), false);
  assert.equal(compareSoundings({ coast: before }, { coast: before }), true);
});
