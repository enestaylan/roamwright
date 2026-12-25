import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { GROUND_FURROW, groundFurrowArrays } from '../geometry/land/ground-furrows.js';

const along = {
  path: [
    [0, 0],
    [0, 4],
    [3, 4],
  ],
  ground: (x, z) => 0.1 * x + 0.05 * z,
};

test('groundFurrowArrays lays two furrows on the ground: lips over it, the groove just clear of it, every triangle up', () => {
  const { position, normal, color } = groundFurrowArrays({ ...along, breaks: 0 });
  assert.equal(position.length % 9, 0);
  assert.equal(normal.length, position.length);
  assert.equal(color.length, position.length);
  let highest = 0;
  for (let k = 0; k < position.length; k += 3) {
    const over = position[k + 1] - along.ground(position[k], position[k + 2]);
    assert.ok(over >= GROUND_FURROW.groove * 0.5 - 1e-6 && over <= GROUND_FURROW.lip * (1 + GROUND_FURROW.wander) + 1e-6);
    highest = Math.max(highest, over);
    assert.ok(normal[k + 1] > 0.5, 'its relief is low: every normal points mostly up');
  }
  assert.ok(highest > GROUND_FURROW.lip * 0.7, 'its lips stand up out of the ground');
  for (let t = 0; t < position.length; t += 9) {
    const ax = position[t + 3] - position[t],
      az = position[t + 5] - position[t + 2],
      bx = position[t + 6] - position[t],
      bz = position[t + 8] - position[t + 2];
    assert.ok(az * bx - ax * bz >= -1e-9, 'wound to face up');
  }
  // the groove is the floor's colour, darker than the dust of the lips
  let darkest = 1;
  for (let k = 0; k < color.length; k += 3) darkest = Math.min(darkest, color[k]);
  assert.ok(darkest < GROUND_FURROW.dust[0] * 0.5);
});

test('groundFurrowArrays breaks its furrows off now and then, the same way for the same random source', () => {
  const whole = groundFurrowArrays({ ...along, breaks: 0 }).position.length,
    broken = groundFurrowArrays({ ...along, breaks: 0.2, random: mulberry32(7) }).position,
    again = groundFurrowArrays({ ...along, breaks: 0.2, random: mulberry32(7) }).position;
  assert.ok(broken.length < whole);
  assert.deepEqual(again, broken);
  assert.ok(groundFurrowArrays({ ...along, furrows: 3, breaks: 0 }).position.length > whole * 1.4);
});
