/** Fronts that lean: they keep their foot, meet at the corners, take the roof with them, and still stop whoever flies there. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { leansOf } from '../geometry/premises/leaning-fronts.js';

const plan = more => ({
    name: 'Gallery',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 5, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
    ...more,
  }), // prettier-ignore
  // how far the faces of an outside reach at some height, `[least x, most x, least z, most z]`
  reachAt = (building, low, high) => {
    const { position, faces } = buildOutside(building).faces.parts(),
      reach = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < faces * 4; i++) {
      const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
      if (y < low || y > high) continue;
      reach[0] = Math.min(reach[0], x);
      reach[1] = Math.max(reach[1], x);
      reach[2] = Math.min(reach[2], z);
      reach[3] = Math.max(reach[3], z);
    }
    return reach;
  },
  near = (told, wanted) => told.forEach((value, i) => assert.ok(Math.abs(value - wanted[i]) < 0.03, `${told} for ${wanted}`));

test('all four lean out: the foot stays, the top is wider on every side, corners closed', () => {
  const crown = { kind: 'none' },
    building = readBuilding(plan({ front: { lean: Math.atan(0.1), crown } }));
  near(reachAt(building, -2, 0.001), [0, 12, 0, 8]);
  near(reachAt(building, 4.99, 5.02), [-0.5, 12.5, -0.5, 8.5]);
});

test('one leans and its neighbours go with it, one leans in', () => {
  const one = readBuilding(plan({ front: { crown: { kind: 'none' } }, fronts: [{ near: [6, 8], lean: Math.atan(0.1) }] }));
  near(reachAt(one, 4.99, 5.02), [0, 12, 0, 8.5]);
  const within = readBuilding(plan({ front: { crown: { kind: 'none' } }, fronts: [{ near: [6, 8], lean: -Math.atan(0.1) }] }));
  assert.equal(leansOf(within.fronts).size, 3);
  assert.equal(leansOf(readBuilding(plan()).fronts).size, 0);
  assert.throws(() => buildOutside(readBuilding(plan({ front: { lean: 1 } }))), /radians/);
});

test('whoever flies under its top is stopped by it, and nobody at its foot', () => {
  const [plumb, leaning] = [plan(), plan({ front: { lean: Math.atan(0.1) } })].map(each => buildingSolids(readBuilding(each))),
    beyond = solids => solids.filter(({ points }) => points.some(([, z]) => z > 8.05));
  assert.equal(beyond(plumb).length, 0);
  assert.ok(beyond(leaning).length > 1 && beyond(leaning).every(({ y0 }) => y0 > 2.5));
});
