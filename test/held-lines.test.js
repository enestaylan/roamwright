import assert from 'node:assert/strict';
import test from 'node:test';
import { heldAlong, RIVER_HOLDS } from '../geometry/land/held-lines.js';

test('the ground along a line is held in a row of boxes that cover all of it', () => {
  const line = Array.from({ length: 101 }, (_, i) => [i * 20, 40 * Math.sin(i / 9)]),
    held = heldAlong(line, { reach: 25, stretch: 300 }),
    boxes = held.filter(({ level }) => level === 0).map(({ box }) => box);
  assert.equal(held.length, boxes.length * RIVER_HOLDS.length, 'each box at each level');
  assert.ok(boxes.length >= 6 && boxes.length <= 7, 'a box to a stretch');
  for (const [i, [x, z]] of line.entries())
    assert.ok(
      boxes.some(([x0, z0, x1, z1]) => x0 <= x - 25 && z0 <= z - 25 && x1 >= x + 25 && z1 >= z + 25),
      `point ${i} lies in a box with its reach`,
    );
  assert.ok(boxes.every(([x0, , x1]) => x1 - x0 <= 300 + 20 + 50));
});

test('a line of one point is held too', () => {
  const holds = [{ range: 10, level: 0 }];
  assert.deepEqual(heldAlong([[3, 4]], { reach: 1, holds }), [{ box: [2, 3, 4, 5], range: 10, level: 0 }]);
});
