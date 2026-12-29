import assert from 'node:assert/strict';
import test from 'node:test';

import { GB } from '../geometry/builder/builder.js';
import { wallCreeper } from '../geometry/props/wall-creeper.js';

function cornersOf(told) {
  const builder = new GB();
  wallCreeper(builder, { wide: 5, high: 9, ...told });
  const geometry = builder.build(),
    place = geometry.getAttribute('position'),
    normal = geometry.getAttribute('normal');
  return Array.from({ length: place.count }, (_, i) => ({ x: place.getX(i), y: place.getY(i), z: place.getZ(i), out: normal.getZ(i) }));
}

test('a creeper lies on its wall and narrows upwards', () => {
  const corners = cornersOf({ top: 0.2 }),
    breadth = (from, to) => Math.max(...corners.filter(({ y }) => y > from && y < to).map(({ x }) => Math.abs(x)));
  assert.ok(corners.length > 3000);
  assert.ok(corners.every(({ y, z }) => y > -0.3 && y < 9.2 && z > -0.05 && z < 0.5));
  assert.ok(breadth(7, 9) < breadth(0, 2) * 0.7, `${breadth(7, 9)} of ${breadth(0, 2)}`);
});

test('it is cut back from the windows it is told of, and thinner where it is told so', () => {
  const window = [0, 3, 1.4, 1.6],
    within = told => cornersOf(told).filter(({ x, y, z }) => z > 0.05 && Math.abs(x) < 0.45 && y > 3.3 && y < 4.4).length;
  assert.equal(within({ clear: [window] }), 0);
  assert.ok(within({}) > 50);
  assert.ok(cornersOf({ thick: 0.5 }).length < cornersOf({}).length * 0.5);
});
