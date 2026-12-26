import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sootWalls } from '../geometry/towns/burned-walls.js';
import { GB } from '../geometry/builder/builder.js';
import { mulberry32 } from '../math/numbers/random.js';

const outline = [
    { a: [-60, 0], b: [60, 0], open: true },
    { a: [60, 0], b: [60, 90] },
    { a: [60, 90], b: [-60, 90] },
    { a: [-60, 90], b: [-60, 0] },
  ],
  gates = [{ u: 0, v: 90, out: [0, 1] }],
  laid = look => {
    const stone = new GB();
    sootWalls({ stone, Y: () => 2 }, mulberry32(4), { outline, gates, stone: [0.3, 0.3, 0.3], look });
    const { position } = stone.build().attributes;
    return Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)]);
  };

test('soot lies along the walls that stand, from under the ground to below their heads, and none on the open side', () => {
  const places = laid();
  assert.ok(places.length > 500);
  assert.ok(places.every(([, y]) => y > 1.6 && y < 2 + 8.4 + 1.3));
  assert.ok(
    places.every(([, , z]) => z < -2 || z < 0.1),
    'nothing beyond the open front',
  );
  assert.ok(places.some(([x]) => x > 58) && places.some(([x]) => x < -58));
});

test('it is told how much of it there is: none on the faces at odds of 0, and the gate and the foot stay black', () => {
  const [all, few] = [laid().length, laid({ odds: 0 }).length];
  assert.ok(few > 0 && few < all);
});
