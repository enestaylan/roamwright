import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { timberJetty } from '../geometry/towns/timber-jetty.js';
import { createSetFrame } from '../runtime/loading/lazy-sets.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
function builtOf(told) {
  const kit = houses.kitNew(),
    joints = timberJetty(houses.site(kit, { seed: 3 }), { seed: 3, ...told }),
    geometry = kit.wood.build();
  geometry.computeBoundingBox();
  return { joints, box: geometry.boundingBox, corners: geometry.attributes.position.count };
}

test('a sound jetty reaches as far as its bays, and carries a visitor there', () => {
  const { joints, box } = builtOf({ bays: 3, bay: 10, down: 8, walked: true, solid: true });
  assert.ok(Math.abs(box.max.z - 30) < 0.2);
  assert.ok(Math.abs(box.min.y + 8) < 0.2);
  assert.equal(joints.end.at.elements[14], 30);
  assert.equal(joints.treads[0].deep, 30);
  assert.equal(joints.solids.length, 6);
});

test('past the last sound bay of a wrecked one its boards hang and its piles are broken off', () => {
  const { joints, box } = builtOf({ bays: 1, lost: 3, bay: 10, water: 1.8, walked: true });
  assert.equal(joints.treads[0].deep, 10, 'what is gone carries nobody');
  assert.ok(box.max.z > 25 && box.max.z < 45);
  assert.ok(builtOf({ bays: 0, lost: 2 }).corners > 0, 'even where none stands');
});

test('a set drawn by a chance of its own leaves the numbers of what comes after as they were', () => {
  const frame = () => createSetFrame({ space: { ground: () => 0 }, origin: { x: 5, z: 0 }, seed: 9 }),
    [plain, other] = [frame(), frame()],
    drawn = [];
  other.drawnBy(() => 0.25).build((_, random) => drawn.push(random(), random()));
  other.drawnBy(() => 0.25).block({ x: 1, z: 2, r: 1 });
  assert.deepEqual(drawn, [0.25, 0.25]);
  assert.equal(other.rng(), plain.rng());
  assert.deepEqual(other.solid, [{ x: 6, z: 2, r: 1 }], 'it is the same set');
});
