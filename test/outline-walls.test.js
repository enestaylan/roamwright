import assert from 'node:assert/strict';
import test from 'node:test';
import { outlineWalls } from '../math/plane/outline-walls.js';

const YARD = [[0, 0], [8, 0], [8, 5], [0, 5]]; // prettier-ignore

test('walls run from corner to corner, and leave the middle of the side with the door open', () => {
  assert.deepEqual(outlineWalls(YARD).map(({ from, to }) => [from, to]), YARD.map((corner, i) => [corner, YARD[(i + 1) % 4]])); // prettier-ignore
  const stretches = outlineWalls(YARD, { door: 2, gap: 2 }),
    [before, after] = stretches.filter(({ jamb }) => jamb !== undefined);
  assert.equal(stretches.length, 5);
  assert.deepEqual([before.from, before.to, after.from, after.to], [[8, 5], [5, 5], [3, 5], [0, 5]]); // prettier-ignore
  assert.deepEqual([before.side, before.jamb, after.jamb], [2, 0, 1]);
});

test('a side no longer than its door is left open', () => {
  assert.equal(outlineWalls(YARD, { door: 1, gap: 6 }).length, 3);
});
