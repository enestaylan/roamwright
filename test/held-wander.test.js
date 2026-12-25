import assert from 'node:assert/strict';
import test from 'node:test';
import { createHeldWander } from '../geometry/land/coast-wander.js';
import { createNoise } from '../math/numbers/noise.js';

const noise = createNoise(5),
  road = [
    [0, 0],
    [800, 0],
  ],
  options = { noise, seed: 4, lines: [{ line: road, clear: 70 }], spots: [[400, 900, 130]], fade: 150 },
  wander = createHeldWander(options),
  along = z => Array.from({ length: 81 }, (_, k) => wander(k * 10, z));

test('a rim stays as drawn by a road and a place, and wanders where nothing holds it', () => {
  assert.ok(along(40).every(metres => metres === 0));
  assert.equal(wander(400, 1000), 0);
  const free = along(450);
  assert.ok(Math.max(...free) - Math.min(...free) > 40, `from ${Math.min(...free)} to ${Math.max(...free)}`);
});

test('it comes free without a step, and the same from the same seed', () => {
  for (let z = 60; z < 260; z++) assert.ok(Math.abs(wander(300, z + 1) - wander(300, z)) < 12, `at ${z}`);
  assert.equal(createHeldWander(options)(300, 450), wander(300, 450));
  assert.notEqual(createHeldWander({ ...options, seed: 5 })(300, 450), wander(300, 450));
});
