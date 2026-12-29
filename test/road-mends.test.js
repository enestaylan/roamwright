/** Where a road was mended: within its kerbs, never over another's mouth, the same each time. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roadMends } from '../geometry/ground/road-mends.js';

const road = { line: [[0, 0], [60, 0], [60, 90]], width: 6 }; // prettier-ignore

test('mends lie within the road, and none where it is not open', () => {
  const mends = roadMends(road, { every: 8, seed: 3 });
  assert.ok(mends.length > 8);
  for (const { points } of mends)
    for (const [x, z] of points)
      assert.ok((Math.abs(z) <= 3 && x > -0.01 && x < 63.01) || (Math.abs(x - 60) <= 3 && z > -3.01 && z < 90.01), `${x} ${z}`);
  assert.deepEqual(roadMends(road, { every: 8, seed: 3 }), mends);
  const open = roadMends(road, { every: 8, seed: 3, isOpen: x => x < 40 });
  assert.ok(open.length && open.every(({ points }) => points.every(([x]) => x < 40)));
});

test('a trench goes from kerb to kerb', () => {
  const [{ points }] = roadMends(road, { trenches: 1 }),
    across = points.map(([, z]) => z);
  assert.ok(Math.max(...across) - Math.min(...across) > 5.9);
});
