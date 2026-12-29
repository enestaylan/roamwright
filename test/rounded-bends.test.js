// An arc told in a few straight pieces becomes round again, and corners stay corners.
import assert from 'node:assert/strict';
import test from 'node:test';
import { roundedBends } from '../math/plane/curve.js';

test('a coarse circle comes out round', () => {
  const coarse = Array.from({ length: 16 }, (_, i) => [5 * Math.cos((i * Math.PI) / 8), 5 * Math.sin((i * Math.PI) / 8)]),
    round = roundedBends(coarse);
  assert.ok(round.length >= 60, `${round.length} sides`);
  for (const point of round) assert.ok(Math.abs(Math.hypot(...point) - 5) < 0.02);
});

test('corners stay sharp and straight sides straight', () => {
  const square = [[0, 0], [0, 4], [4, 4], [4, 0]]; // prettier-ignore
  assert.deepEqual(roundedBends(square), square);
  const apse = [[-4, 0], [-4, 6], [4, 6], [4, 0], [2.8, -2.8], [0, -4], [-2.8, -2.8]]; // prettier-ignore
  const out = roundedBends(apse, { corner: 1 });
  for (const point of apse) assert.ok(out.some(([x, z]) => x === point[0] && z === point[1]));
  assert.ok(out.filter(([, z]) => z > 0.1).every(([x, z]) => Math.abs(Math.abs(x) - 4) < 0.2 || z === 6));
});
