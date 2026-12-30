/** Glass in part of a flat roof: cut out of ceiling and roof and nowhere else, light in the room, and still a roof to stand on. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { SLAB } from '../geometry/premises/plan-rooms.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { createRoomSight } from '../geometry/premises/room-sight.js';

const plan = (rooflights, more = {}) => ({
    name: 'Drawing room',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.6, rooms: { name: 'room', rooflights, doors: [{ at: [6, 8] }] } }],
    ...more,
  }), // prettier-ignore
  HOLES = [
    [4, 4, 1, 3],
    [8, 4, 1, 3],
  ];

// The area of the level faces at a height that look up (1) or down (-1).
function areaAt(faces, height, looks) {
  const { position, normal, faces: count } = faces.parts();
  let sum = 0;
  for (let face = 0; face < count; face++) {
    const corners = [0, 1, 3, 2].map(k => [0, 1, 2].map(axis => position[(face * 4 + k) * 3 + axis]));
    if (normal[face * 16 + 1] * looks < 100 || corners.some(([, y]) => Math.abs(y - height) > 0.02)) continue;
    sum += Math.abs(corners.reduce((all, [x, , z], i) => all + x * corners[(i + 1) % 4][2] - corners[(i + 1) % 4][0] * z, 0)) / 2;
  }
  return sum;
}

test('a roof light opens the ceiling and the roof by its own size', () => {
  const [plain, lit] = [undefined, { at: HOLES, frame: 0.1, high: 0.3 }].map(told => readBuilding(plan(told))),
    [ceilings, roofs] = [
      [plain, lit].map(building => areaAt(buildCell(building, building.cells[0]).faces, 3.6 - SLAB, -1)),
      [plain, lit].map(building => areaAt(buildOutside(building).faces, 3.61, 1)),
    ];
  assert.ok(Math.abs(roofs[0] - roofs[1] - 2 * 1.2 * 3.2) < 0.01, `${roofs}`);
  assert.ok(Math.abs(ceilings[0] - ceilings[1] - 6) < 0.01, `${ceilings}`);
  const { windows, panes } = buildCell(lit, lit.cells[0]);
  assert.equal(windows.filter(({ ny }) => ny === -1).length, 2);
  assert.ok(Math.abs(areaAt(panes, 3.88, 1) - 6) < 0.01);
  assert.ok(Math.abs(areaAt(buildOutside(lit).lids[0].faces, 3.88, 1) - 6) < 0.01);
});

test('a round one takes a round piece out of ceiling and roof, and is as wide as it says', () => {
  const [plain, lit] = [undefined, { at: [[4, 4, 2]], round: true, frame: 0.1, high: 0.3 }].map(told => readBuilding(plan(told))),
    disc = across => (20 / 2) * Math.sin((2 * Math.PI) / 20) * (across / 2) ** 2, // of twenty sides
    lost = (build, height, looks) => areaAt(build(plain), height, looks) - areaAt(build(lit), height, looks);
  assert.ok(Math.abs(lost(building => buildOutside(building).faces, 3.61, 1) - disc(2.2)) < 0.01);
  assert.ok(Math.abs(lost(building => buildCell(building, building.cells[0]).faces, 3.6 - SLAB, -1) - disc(2)) < 0.01);
  const over = createRoomSight(lit).openings.filter(({ n }) => n[1] === 1);
  assert.deepEqual(over.map(({ corners }) => corners.length), [20]); // prettier-ignore
  assert.throws(() => readBuilding(plan({ at: [[11.5, 4, 2]], round: true })), /not all over its room/);
});

test('it is seen into from above, and stood on', () => {
  const lit = readBuilding(plan(HOLES)),
    over = createRoomSight(lit).openings.filter(({ n }) => n[1] === 1);
  assert.equal(over.length, 2);
  assert.deepEqual(buildingSolids(lit).length, buildingSolids(readBuilding(plan(undefined))).length);
});

test('one that has no roof over it, or no room under it, is refused by name', () => {
  assert.throws(() => readBuilding(plan([[12, 4, 1, 1]])), /not all over its room/);
  assert.throws(() => readBuilding(plan({ at: HOLES, tint: 1 })), /no word "tint"/);
  assert.throws(() => readBuilding(plan(HOLES, { roof: { kind: 'pitched' } })), /flat roof/);
  const [ground] = plan(HOLES).storeys;
  assert.throws(() => readBuilding(plan(HOLES, { storeys: [ground, { height: 3, rooms: { name: 'attic' } }] })), /storey above/);
});
