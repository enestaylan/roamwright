/** What stands in a tower and in a wrecked room, and what lies round a great camp: a winding stair, a floor's bed, a broken wheel, bones and far fires. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { asPlaces, roundPlaces } from '../geometry/ground/scattered-places.js';
import { distantFires } from '../geometry/props/distant-fires.js';
import { createRemains, litterBones } from '../geometry/props/remains.js';
import { KIT_KEYS } from '../geometry/towns/house-kit-frame.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { flagFloor } from '../geometry/towns/masonry-parts.js';
import { cartWheel } from '../geometry/towns/rough-parts.js';
import { windingStair } from '../geometry/towns/winding-stair.js';

const shapes = createUnitShapes(),
  houses = createHouseKit({ shapes });
function corners(build) {
  const kit = houses.kitNew();
  build(houses.site({ ...kit, groundAt: () => 0 }, { seed: 5 }));
  return KIT_KEYS.flatMap(kind => [...kit[kind].p]);
}
const reach = (points, axis) => {
  const values = points.filter((_, i) => i % 3 === axis);
  return [Math.min(...values), Math.max(...values)];
};

test('a winding stair climbs its whole height within its breadth, and hangs where it is told', () => {
  const told = { up: 2, high: 9, wide: 2.6, turns: 3, rail: 1 };
  let top;
  const made = corners(into => (top = windingStair(into, told).top)),
    [low, high] = reach(made, 1),
    [left, right] = reach(made, 0);
  assert.ok(low >= 1.99 && high > 11 && high < 12.2, `from ${low} to ${high}`);
  assert.ok(left > -1.5 && right < 1.5, `from ${left} to ${right}`);
  assert.ok(top);
  assert.ok(corners(into => windingStair(into, { ...told, rail: 0 })).length < made.length, 'without a rail there is less of it');
  assert.deepEqual(
    corners(into => windingStair(into, told)),
    made,
  );
});

test('a floor laid in a bed shows nothing under it in its joints, and keeps its level', () => {
  const told = { wide: 4, deep: 4 },
    bare = corners(into => flagFloor(into, told)),
    bedded = corners(into => flagFloor(into, { ...told, bed: 0x1d1a17 }));
  assert.ok(bedded.length > bare.length);
  assert.equal(reach(bedded, 1)[1], reach(bare, 1)[1]);
});

test('a broken wheel has lost a part of its rim, a whole one none', () => {
  const whole = corners(into => cartWheel(into, { spokes: 10 }));
  assert.deepEqual(
    corners(into => cartWheel(into, { spokes: 10, broken: 0 })),
    whole,
  );
  assert.ok(corners(into => cartWheel(into, { spokes: 10, broken: 0.3 })).length < whole.length);
});

test('places strewn round a middle keep their distance and what is in their way, and serve as a part’s places', () => {
  const places = roundPlaces({ count: 200, inner: 2, outer: 6, x: 10, z: -4, but: x => x > 14, seed: 3 });
  assert.ok(places.length > 100 && places.length < 200);
  for (const { x, z } of places) {
    const far = Math.hypot(x - 10, z + 4);
    assert.ok(far >= 2 && far <= 6 && x <= 14);
  }
  const [first] = asPlaces(places, ({ share }) => ({ up: share }));
  assert.deepEqual(first, { aside: places[0].x, ahead: places[0].z, turn: places[0].turn, up: places[0].share });
});

test('bones and far fires lie on the ground, one at each place', () => {
  const places = roundPlaces({ count: 60, outer: 30, seed: 8 }),
    groundAt = x => 5 + x * 0.1,
    bones = createRemains(),
    flames = new GB();
  litterBones(bones, shapes, places, { colorOf: () => [0.7, 0.66, 0.56], groundAt, skulls: 0.2 });
  assert.equal(bones.count, places.length);
  assert.ok(bones.shapes().length === 2, 'bones and skulls');
  distantFires(flames, shapes, places, { groundAt });
  const ups = reach([...flames.p], 1);
  assert.ok(ups[0] >= 1.9 && ups[1] <= 9, String(ups));
});
