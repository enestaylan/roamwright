import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { boxesOfRoom } from 'roamwright/geometry/premises/room-boxes.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { stretchesOf } from 'roamwright/geometry/premises/room-dressing.js';
import { fitRoom } from 'roamwright/geometry/premises/room-fittings.js';
import { wallsBehind } from 'roamwright/geometry/premises/walls-behind.js';

// A house of one hall, or of one hall with rooms behind it.
const house = (outline, rooms, more) => readBuilding({ name: 'House', outline, storeys: [{ height: 3.4, rooms }], ...more });
const boxes = (building, room) => {
  const cell = building.cells.find(each => each.rooms.includes(room));
  return boxesOfRoom(building, room, buildCell(building, cell).floors.get(room.id));
};
// The middles of the four sides of a box, one's back to each.
const sides = ({ wide, deep }) => [
  { x: 0, z: -deep / 2, yaw: 0 },
  { x: 0, z: deep / 2, yaw: Math.PI },
  { x: -wide / 2, z: 0, yaw: Math.PI / 2 },
  { x: wide / 2, z: 0, yaw: -Math.PI / 2 },
];
// How far a place in the frame of a box lies before the nearest wall of the room that looks the same way.
function before(building, room, box, { x, z, yaw }) {
  const [cos, sin] = [Math.cos(box.yaw), Math.sin(box.yaw)],
    [px, pz] = [box.x + x * cos + z * sin, box.z - x * sin + z * cos],
    [lx, lz] = [Math.sin(yaw + box.yaw), Math.cos(yaw + box.yaw)];
  const far = stretchesOf(building, room)
    .filter(({ frame }) => frame.nx * lx + frame.nz * lz > 0.999)
    .map(({ frame, offset }) => (px - frame.x) * frame.nx + (pz - frame.z) * frame.nz - offset);
  return Math.min(...far.map(Math.abs));
}

test('a place is laid on a slanting wall and turned as the wall is', () => {
  const askew = house(
      [
        [0, 0],
        [0, 8],
        [12, 8],
        [10, 0],
      ],
      { name: 'hall', doors: [{ at: [6, 8] }] },
    ),
    [hall] = askew.rooms,
    [box] = boxes(askew, hall),
    onWall = wallsBehind(askew, hall, box);
  const laid = sides(box).map(place => onWall(place, { gap: 0.05, wide: 0.6 }));
  assert.ok(laid.filter(Boolean).length >= 3);
  for (const place of laid.filter(Boolean)) assert.ok(Math.abs(before(askew, hall, box, place) - 0.05) < 1e-6);
  const turns = laid.filter(Boolean).map(({ yaw }, i) => Math.abs(Math.sin(2 * (yaw - sides(box)[i].yaw))));
  assert.ok(
    turns.some(turn => turn > 0.05),
    'one of them is turned with the slanting wall',
  );
});

test('where the wall has a corner, nothing hangs in the air before it', () => {
  // an L: its long arm 6 m deep, its short one another 6 m
  const bent = house(
      [
        [0, 0],
        [0, 12],
        [5, 12],
        [5, 6],
        [14, 6],
        [14, 0],
      ],
      { name: 'hall', doors: [{ at: [7, 0] }] },
    ),
    [hall] = bent.rooms;
  let none = 0;
  for (const box of boxes(bent, hall)) {
    const onWall = wallsBehind(bent, hall, box);
    for (const side of sides(box))
      for (let along = -0.45; along <= 0.45; along += 0.05) {
        const isAcross = side.x === 0,
          place = isAcross ? { ...side, x: along * box.wide } : { ...side, z: along * box.deep },
          at = onWall(place, { wide: 1 });
        if (at) assert.ok(before(bent, hall, box, at) < 1e-6);
        else none++;
      }
  }
  assert.ok(none > 0, 'the open side towards the other arm has no wall');
});

test('a pane is a wall only to what is told so', () => {
  const lit = house(
      [
        [0, 0],
        [0, 6],
        [8, 6],
        [8, 0],
      ],
      {
        cut: 'x',
        at: [4],
        parts: [
          { name: 'office', sides: { next: 'glass' }, doors: [{ at: [2, 6] }] },
          { name: 'next', doors: [{ at: [6, 6] }] },
        ],
      },
    ),
    office = lit.rooms.find(room => room.name === 'office');
  const panes = stretchesOf(lit, office).filter(each => !each.isSolid);
  assert.equal(panes.length, 1);
  const [box] = boxes(lit, office),
    onWall = wallsBehind(lit, office, box),
    toPane = sides(box).filter(place => !onWall(place, { wide: 1 }));
  assert.equal(toPane.length, 1);
  assert.ok(onWall(toPane[0], { wide: 1, orGlass: true }));
});

test('all that hangs in a furnished room with slanting walls lies on them', () => {
  const askew = house(
      [
        [0, 0],
        [0, 14],
        [22, 14],
        [19, 0],
      ],
      { name: 'hall', use: 'refectory', doors: [{ at: [10, 14] }] },
    ),
    [hall] = askew.rooms,
    { floors } = buildCell(askew, askew.cells[0]),
    { fits } = fitRoom(askew, hall, floors.get(hall.id), { detail: 2, isMarked: true });
  let hung = 0;
  for (const { builders, matrix, marks } of fits)
    for (const { name, from, to } of marks ?? []) {
      if (!['framedPicture', 'noticeBoard', 'extinguisher', 'wallClock', 'menuBoard'].includes(name)) continue;
      hung++;
      const e = matrix.elements;
      let nearest = Infinity;
      for (const { frame, offset } of stretchesOf(askew, hall)) {
        let least = Infinity;
        for (const [stuff, { positions: p }] of Object.entries(builders))
          for (let i = (from[stuff] ?? 0) * 3; i < (to[stuff] ?? 0) * 3; i += 3) {
            const x = e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12],
              z = e[2] * p[i] + e[6] * p[i + 1] + e[10] * p[i + 2] + e[14];
            least = Math.min(least, (x - frame.x) * frame.nx + (z - frame.z) * frame.nz - offset);
          }
        nearest = Math.min(nearest, Math.abs(least));
      }
      assert.ok(nearest < 0.07, `${name} hangs ${nearest.toFixed(2)} m before its wall`);
    }
  assert.ok(hung > 0);
});
