import assert from 'node:assert/strict';
import test from 'node:test';
import { floorsOver } from '../geometry/ground/floors-over.js';

test('one stands on a floor where it lies, turned as it is, and on the ground beside and over it', () => {
  const ground = (x, z) => -0.1 * z,
    groundAt = floorsOver(ground, [
      { x: 0, z: 4, y: 1.2, wide: 3, long: 16 },
      { x: 40, z: 0, y: 2, turn: Math.PI / 2, wide: 2, long: 10 },
    ]);
  assert.equal(groundAt(1, 12), 1.2);
  assert.equal(groundAt(2, 12), ground(2, 12), 'beside it');
  assert.equal(groundAt(0, 21), ground(0, 21), 'past its end');
  assert.equal(groundAt(48, 0.5), 2);
  assert.equal(groundAt(38, 0.5), ground(38, 0.5));
  assert.equal(floorsOver((x, z) => 5, [{ x: 0, z: 0, y: 1, wide: 4, long: 4 }])(0, 2), 5, 'the ground rises over it');
  assert.equal(floorsOver(ground, []), ground);
});
