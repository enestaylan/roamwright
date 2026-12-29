// The rooms of a school of art: every studio holds what it is for and a dozen small things more, its machines are whole, and no long wall of its house is bare.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { artSchoolDressing, underStairs } from '../geometry/premises/art-school-dressing.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { dressRoom } from '../geometry/premises/room-dressing.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { ATELIER } from '../geometry/props/atelier-kinds.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { ATELIER_USES } from '../geometry/rooms/atelier-uses.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';

const boundsOf = builder => {
  const at = builder.build().getAttribute('position').array,
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < at.length; i++) {
    assert.ok(Number.isFinite(at[i]));
    low[i % 3] = Math.min(low[i % 3], at[i]);
    high[i % 3] = Math.max(high[i % 3], at[i]);
  }
  return { low, high, triangles: at.length / 9 };
};

test('every tool, machine and cast is whole at each distance, stands on its foot, and is plainer from afar', () => {
  for (const name of Object.keys(ATELIER)) {
    const [near, , far] = [0, 1, 2].map(detail => {
      const into = new GeometryBuilder();
      buildThing(into, name, { seed: 5, detail });
      return boundsOf(into);
    });
    if (name !== 'armLamp' && name !== 'drawingPlace') assert.ok(near.low[1] > -0.02, `${name} goes down to ${near.low[1]}`);
    assert.ok(near.high[1] < 2.2, `${name} is ${near.high[1]} m high`);
    assert.ok(far.triangles <= near.triangles, name);
  }
});

test('its seed makes another of each: no two boards of tools, casts or racks alike', () => {
  for (const name of ['toolBoard', 'plasterHead', 'plasterSolids', 'dryingRack', 'clothRolls', 'pinUpWall']) {
    const made = [1, 2].map(seed => {
      const into = new GeometryBuilder();
      buildThing(into, name, { seed });
      return into.build().getAttribute('position').array.join();
    });
    assert.notEqual(made[0], made[1], name);
  }
});

test('an art collection changes the work on a stand, desk, pin board and wall without moving the supports', () => {
  for (const [thing, joint] of [
    ['easelWithCanvas', 'frame'],
    ['drawingPlace', 'table'],
    ['pinUpWall', 'board'],
    ['framedPicture', 'picture'],
  ]) {
    const show = artSeed => {
      const into = new GeometryBuilder();
      const made = buildThing(into, thing, { seed: 43, artSeed });
      return { where: made[joint], points: into.build().getAttribute('position').array };
    };
    const first = show(1),
      next = show(2);
    assert.deepEqual(first, show(1), thing);
    assert.deepEqual(first.where, next.where, thing);
    assert.notDeepEqual(first.points, next.points, thing);
  }
});

test('each studio, small or large, is full, and its seats and tops stand in it', () => {
  for (const use of Object.keys(ATELIER_USES))
    for (const [wide, deep] of [
      [7, 6],
      [13, 9],
    ]) {
      // prettier-ignore
      const room = startRoom(use, { x: 0, z: 0 });
      furnishRoom(room, use, { wide, deep, doors: [[wide * 0.2, deep / 2]] });
      const pieces = room.solid.length + room.tops.length;
      assert.ok(pieces >= 12, `${use} ${wide} x ${deep} m: ${pieces}`);
      for (const { x, z } of room.solid) assert.ok(Math.abs(x) < wide / 2 && Math.abs(z) < deep / 2, `${use}: something at ${x}, ${z}`);
    }
});

const SCHOOL = {
    name: 'School',
    outline: [[0, 0], [0, 12], [30, 12], [30, 0]], // prettier-ignore
    style: { dressing: artSchoolDressing({ texts: ['Life drawing'] }), called: { drawingStudio: 'Studio' } },
    storeys: [
      {
        height: 3.6,
        rooms: {
          cut: 'z',
          at: [8.6],
          parts: [
            { name: 'studio', use: 'drawingStudio', doors: ['passage'] },
            { name: 'passage', use: 'studyCorridor', doors: [{ at: [15, 12], wide: 1.8 }] },
          ],
        },
      },
    ],
  },
  dressed = name => {
    const building = readBuilding(SCHOOL),
      room = building.rooms.find(each => each.name === name),
      cell = building.cells.find(({ rooms }) => rooms.includes(room));
    return dressRoom(building, room, buildCell(building, cell).floors.get(room.id), { rules: building.style.dressing });
  };

test('a corridor with a use of its own is a way like any other: hung with work, with the plate of the studio at its door and none of its own', () => {
  const things = dressed('passage'),
    count = name => things.filter(({ thing }) => thing === name).length;
  assert.ok(count('pinUpWall') + count('framedPicture') >= 4);
  assert.ok(count('noticeBoard') >= 1 && count('exitSign') >= 1);
  const plates = things.filter(({ thing }) => thing === 'roomSign');
  assert.equal(plates.length, 1);
  assert.equal(plates[0].told.under.text, 'Studio');
  assert.equal(dressed('studio').filter(({ thing }) => thing === 'roomSign').length, 0);
});

test('what waits under the stairs stands on the floor within a metre across and three along, however it is turned', () => {
  for (const turn of [0, Math.PI / 2]) {
    const rows = underStairs([10, 20], turn);
    assert.ok(rows.length > 8);
    for (const { places } of rows)
      for (const [x, z] of places) {
        const [across, along] = turn ? [z - 20, x - 10] : [x - 10, z - 20];
        assert.ok(Math.abs(across) <= 0.5 + 1e-9 && Math.abs(along) <= 1.25 + 1e-9, `${x}, ${z}`);
      }
  }
});
