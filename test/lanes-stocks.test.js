// What a camp or a town that grew by itself has: lanes that wind, a crowd in its streets, stocks before its gaol and what is trodden into its floors.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { bentLanes, toLane } from '../geometry/ground/bent-lanes.js';
import { floorStain } from '../geometry/props/ground-parts.js';
import { stocks } from '../geometry/props/stocks-part.js';
import { campWalker } from '../geometry/towns/camp-primitives.js';
import { mulberry32 } from '../math/numbers/random.js';
import { streetCrowd } from '../motion/crowds/street-crowd.js';

const boundsOf = into => {
  const geometry = into.geometry?.() ?? into.build();
  geometry.computeBoundingBox();
  return geometry.boundingBox;
};

test('a door looks out onto the nearest lane, and nothing stands in one', () => {
  const family = { every: 20, half: 2, turn: 0, seed: 1, bend: 0 };
  assert.ok(Math.abs(toLane(family, 7, 3).off - 7) < 1e-9);
  assert.ok(Math.abs(toLane(family, 7, 3).yaw - Math.atan2(-1, 0)) < 1e-9, 'back towards x = 0');
  assert.ok(Math.abs(toLane(family, 13, 3).yaw - Math.atan2(1, 0)) < 1e-9, 'on towards x = 20');
  const lanes = bentLanes([family, { ...family, turn: Math.PI / 2 }]);
  assert.equal(lanes(1, 9), null);
  assert.equal(lanes(9, 1), null);
  assert.ok(lanes(9, 9) < 0);
  assert.ok(Math.abs(toLane({ ...family, bend: 1 }, 7, 3).off - 7) > 0.1, 'and winds where it is let');
});

test('a street is thick with people where it is told, and those at the stalls stand', () => {
  const folk = streetCrowd({
      ...{
        from: [0, 0],
        to: [0, 100],
        wide: 8,
        walker: (random, x, z, way) => ({ x, z, ...way, made: campWalker(random, x, z, way) }),
        random: mulberry32(4),
      },
      spans: [[0, 50, 10], [50, 100, 2]], // prettier-ignore
      stands: [{ from: 50, to: 100, every: 5, out: [3, 4] }],
    }),
    walkers = folk.filter(({ pace }) => pace > 0),
    standing = folk.filter(({ pace }) => !pace);
  assert.ok(walkers.filter(({ z }) => z > 50).length > 3 * walkers.filter(({ z }) => z < 50).length);
  assert.ok(walkers.every(({ x, dx, dz }) => Math.abs(x) <= 3 && Math.abs(dx) < 1e-9 && Math.abs(dz) >= 8));
  assert.ok(standing.length > 6 && standing.every(({ x, z }) => Math.abs(x) >= 3 && Math.abs(x) <= 4 && z >= 50));
});

test('stocks have a hole for each limb between two boards, and open on a hinge', () => {
  const shut = new GeometryBuilder(),
    open = new GeometryBuilder(),
    { holes, top } = stocks(shut, { up: 0.8, wide: 2 });
  stocks(open, { up: 0.8, wide: 2, open: 0.9 });
  assert.deepEqual(holes.map(({ at }) => [at.elements[12], at.elements[13]]), [[-0.45, 0.8], [0, 0.8], [0.45, 0.8]]); // prettier-ignore
  assert.ok(boundsOf(shut).max.y <= top.at.elements[13] + 0.02 && boundsOf(open).max.y > 1.8);
  assert.ok(boundsOf(shut).min.y >= -1e-6);
});

test('a stain lies just over its floor and its rim is the floor', () => {
  const into = new GeometryBuilder();
  floorStain(into, { wide: 1, deep: 3, color: 0xff0000, floor: 0x000000 });
  const { min, max } = boundsOf(into),
    geometry = into.geometry?.() ?? into.build(),
    { position, color } = geometry.attributes,
    red = Array.from({ length: position.count }, (_, i) => [Math.hypot(position.getX(i), position.getZ(i) / 3), color.getX(i)]);
  assert.ok(max.z - min.z > 2 && max.x - min.x < 1.5 && Math.abs(max.y - 0.012) < 1e-6);
  assert.ok(red.every(([out, value]) => out > 0.05 || value > 0.9) && red.some(([out, value]) => out > 0.4 && value < 0.01));
});
