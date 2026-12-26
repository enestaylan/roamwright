import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Vector3 } from 'three';
import { createHouseKit, createUnitShapes } from '../index.js';
import { archLine } from '../geometry/towns/arch-line.js';
import { archLeaf } from '../geometry/towns/gate-parts.js';
import { archWall } from '../geometry/towns/masonry-parts.js';
import { roundWall } from '../geometry/towns/round-wall-parts.js';
import { fountainTiers, gardenBasin } from '../geometry/towns/terrace-parts.js';
import { createFountainWater, fountainFalls } from '../rendering/towns/fountain-water.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
function built(make) {
  const kit = houses.kitNew(),
    joints = make(houses.site(kit, { seed: 4 })),
    points = kind => Array.from({ length: kit[kind].p.length / 3 }, (_, i) => kit[kind].p.slice(i * 3, i * 3 + 3));
  return { joints, points };
}
const placeOf = joint => new Vector3().setFromMatrixPosition(joint.at),
  outOf = joint => new Vector3(0, 0, 1).transformDirection(joint.at);

test('a round wall stands on its circle for as much of it as told, its bays looking to the middle', () => {
  const { joints, points } = built(into => roundWall(into, { round: 20, arc: Math.PI, high: 6, thick: 1.2, bay: 7 }));
  assert.equal(joints.bays.length, 9);
  for (const bay of joints.bays) {
    const at = placeOf(bay);
    assert.ok(Math.abs(Math.hypot(at.x, at.z) - 20) < 0.05);
    assert.ok(at.clone().normalize().dot(outOf(bay)) < -0.999, 'its face looks to the middle');
    assert.ok(bay.wide > 5 && bay.wide < 7);
  }
  for (const [x, y, z] of points('stone')) {
    assert.ok(Math.hypot(x, z) > 19.3 && Math.hypot(x, z) < 21.7, `${Math.hypot(x, z)}`);
    assert.ok(z > -1.5, 'nothing behind the middle');
    assert.ok(y < 6.3);
  }
  assert.equal(joints.solids.length, 9);
});

test('a flat arch leaves its way clear under its line, and its leaves fill it', () => {
  const [way, spring, rise] = [12, 6, 2],
    { over } = archLine(way, rise);
  assert.ok(Math.abs(over(0) - rise) < 1e-9 && Math.abs(over(way / 2)) < 1e-9);
  const { points } = built(into => archWall(into, { long: 16, high: 10, thick: 3, way, spring, rise, ringThick: 0.9 }));
  for (const [x, y] of points('stone'))
    if (Math.abs(x) < way / 2 - 0.2) assert.ok(y > spring + over(x) - 0.12, `${x} ${y} hangs into the way`);
  const shut = built(into => archLeaf(into, { aside: way / 2, pair: true, wide: way / 2, spring, rise })).points('wood');
  for (const [x, y, z] of shut)
    assert.ok(Math.abs(z) < 0.11 && Math.abs(x) < way / 2 + 1e-6 && y < spring + over(Math.max(0, Math.abs(x) - 0.7)));
  const open = built(into => archLeaf(into, { aside: way / 2, pair: true, wide: way / 2, spring, rise, ajar: Math.PI / 2 }));
  assert.ok(Math.min(...open.points('wood').map(([x]) => Math.abs(x))) > way / 2 - 0.2, 'open, the way is clear');
  assert.ok(
    open.joints.every(({ solids: [solid] }) => Math.abs(placeOf(solid).z - way / 4) < 1e-6),
    'to the front',
  );
});

test('the water of a fountain falls from each bowl to the one below it', () => {
  const basin = built(into => gardenBasin(into, { wide: 6 })).joints.water,
    { bowls } = built(into => fountainTiers(into)).joints;
  assert.equal(bowls.length, 2);
  assert.ok(bowls[0].wide < bowls[0].lip && placeOf(bowls[1]).y > placeOf(bowls[0]).y);
  const { cylinders, rings } = fountainFalls([
    { y: 0.5, lip: 5, over: 0 },
    { y: 2, lip: 3, over: 0.1 },
  ]);
  assert.ok(
    Math.abs(cylinders[0].y - cylinders[0].height / 2 - 0.5) < 1e-9 && Math.abs(cylinders[0].y + cylinders[0].height / 2 - 2.1) < 1e-9,
  );
  assert.ok(rings[0].innerRadius < cylinders[0].bottomRadius && rings[0].outerRadius > cylinders[0].bottomRadius);
  const scene = new Group(),
    fountain = createFountainWater(scene, { basin, bowls, origin: { x: 10, y: 3, z: 0 } });
  assert.equal(fountain.pools.length, 3);
  assert.ok(fountain.pools.every(({ position }) => position.x === 10 && position.y > 3.4));
  fountain.setTime(2);
  fountain.dispose();
  assert.equal(scene.children.length, 0);
});
