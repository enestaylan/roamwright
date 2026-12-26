import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { sherds } from '../geometry/props/ware-parts.js';
import { branchWalk, logWalls } from '../geometry/towns/log-parts.js';
import { easedProfile, leaningGate, slabWay } from '../geometry/towns/causeway-parts.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
// What a part writes into one builder of a kit: its joints, and the bounds of its corners.
function builtOf(part, told, stuff, more = {}) {
  const kit = houses.kitNew(),
    joints = part(houses.site({ ...kit, ...more }, { seed: 3 }), told),
    geometry = kit[stuff].build();
  geometry.computeBoundingBox();
  return { joints, box: geometry.boundingBox };
}
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test('a way is eased between the crowns it is told, whichever way they are listed', () => {
  const high = easedProfile([[0, 14], [-110, 20.5], [-210, 8.5]]), // prettier-ignore
    back = easedProfile([[-210, 8.5], [-110, 20.5], [0, 14]]); // prettier-ignore
  assert.equal(high(30), 14);
  assert.equal(high(-400), 8.5);
  near(high(-55), 17.25, 1e-9);
  for (const z of [5, 0, -20, -110, -180, -230]) near(high(z), back(z), 1e-9);
});

test('slabs follow the way, and its piers go down as deep as they are told', () => {
  const { box } = builtOf(slabWay, { points: [[0, 2], [-60, 8]], wide: 6, piers: 20, deep: 12 }, 'wall'); // prettier-ignore
  near(box.max.y, 8, 0.12);
  near(box.min.z, -60, 0.3);
  near(box.max.x, 3.06, 0.05);
  assert.ok(box.min.y < -8 && box.min.y > -13);
});

test('a way on a bank stands on the ground under it, and carries a visitor up its slope', () => {
  const ground = (_x, z) => -5 - z * 0.05,
    { joints, box } = builtOf(slabWay, { points: [[0, 0], [40, 10]], wide: 6, slab: 4, banked: true, facing: 1, walked: true }, 'wall', { groundAt: ground }); // prettier-ignore
  near(box.min.y, ground(0, 38) - 1, 0.1);
  near(box.max.x, 3.04, 0.05);
  assert.equal(joints.treads.length, 10);
  assert.ok(joints.treads.every(({ wide, slope }) => wide === 6 && slope > 0));
});

test('two piers take a lintel, and each stops a visitor', () => {
  const { joints, box } = builtOf(leaningGate, { wide: 9, high: 7, lintel: [10, 1.5, 2] }, 'wall');
  near(box.max.y, 8.5, 1e-6);
  assert.equal(joints.solids.length, 2);
  near(new Vector3().setFromMatrixPosition(joints.top.at).y, 8.5, 1e-9);
});

test('walls of logs leave the opening they are told, rounded at its head', () => {
  const told = { wide: 6, deep: 8, high: 3, door: 2, doorHigh: 2, round: 1, beams: 5 },
    { joints, box } = builtOf(logWalls, told, 'wood');
  assert.equal(joints.solids.length, 1);
  near(joints.door.wide, 2, 0);
  near(new Vector3().setFromMatrixPosition(joints.door.at).z, 4, 1e-9);
  assert.ok(box.max.y > 3 && box.max.y < 3.4 && box.min.y > -0.1);
  const kit = houses.kitNew();
  logWalls(houses.site(kit, { seed: 3 }), told);
  const { position } = kit.wood.build().attributes;
  for (let i = 0; i < position.count; i++)
    if (position.getZ(i) > 3.8 && position.getY(i) < 0.9) assert.ok(Math.abs(position.getX(i)) > 0.75, 'a log lies across the doorway');
});

test('a walk of branches lies on the ground it crosses', () => {
  const { box } = builtOf(branchWalk, { long: 10, wide: 2, onGround: true }, 'wood', { groundAt: (x, z) => z * 0.2 });
  near(box.max.y, 2, 0.15);
  near(box.min.y, 0, 0.12);
  near(box.max.x - box.min.x, 2, 0.4);
});

test('the sherds of a broken jar lie on the slope they were flung over', () => {
  const into = new GeometryBuilder();
  sherds(into, { count: 30, flung: 4, left: 0, stain: 0, groundAt: x => x * 0.5 });
  const { position } = into.build().attributes;
  for (let i = 0; i < position.count; i++) {
    const over = position.getY(i) - position.getX(i) * 0.5;
    assert.ok(over > -0.2 && over < 0.3, `a sherd hangs ${over} m over the ground`);
  }
});
