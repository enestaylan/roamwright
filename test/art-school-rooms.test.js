// The rooms of a school of art: every studio holds what it is for and a dozen small things more, its machines are whole, and no long wall of its house is bare.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { artSchoolDressing, underStairs } from '../geometry/premises/art-school-dressing.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { dressRoom } from '../geometry/premises/room-dressing.js';
import { ceilingParts, lampPlaces } from '../geometry/premises/room-ceiling.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { ATELIER } from '../geometry/props/atelier-kinds.js';
import { pictureSpace } from '../geometry/props/exhibit-parts.js';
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

test('a level drafting table keeps its work beside the drawing and the file below it, clear of the knees', () => {
  const desk = { tilt: 0, rule: false, lamp: null, sideSpace: 0.52 },
    make = more => buildThing(new GeometryBuilder(), 'drawingPlace', { ...desk, ...more });
  for (const more of [{ tilt: 0.1 }, { rule: true }, { inUse: 0 }]) assert.deepEqual(make(more).work, []);
  assert.deepEqual(make({ tilt: 0.2 }).file, []);
  const made = make({}),
    top = made.table.board.at.elements[13];
  assert.equal(made.file.top.at.elements[13], top - 0.025);
  const lower = new GeometryBuilder();
  buildThing(lower, 'planChest', {
    at: made.table.under[0].at,
    fits: made.table.under[0],
    suspended: true,
    drawers: 1,
    tall: 0.075,
    foot: 0,
    open: 0,
  });
  const file = boundsOf(lower);
  assert.ok(file.low[1] > 0.55 + 0.17 && Math.abs(file.high[1] - top + 0.025) < 1e-6);
  for (const item of ATELIER.drawingPlace.recipe.work.things) {
    const into = new GeometryBuilder();
    const { work } = buildThing(into, 'drawingPlace', { ...desk, work: { things: [item] }, seed: 13 });
    assert.equal(work.places.length, 1);
    const positions = into.build().getAttribute('position').array;
    let count = 0;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i],
        y = positions[i + 1],
        z = positions[i + 2];
      if (y <= top + 0.01) continue;
      assert.ok(x > 0.05 && x < 0.6 && z > -0.4 && z < 0.12, JSON.stringify({ x, y, z }));
      count++;
    }
    assert.ok(count > 0);
  }
});

test('prints suspended above a studio meet the ceiling and stay between light fittings', () => {
  const rule = {
    thing: 'framedPicture',
    at: 'ceiling',
    every: 2.3,
    told: { ceiling: true, wireDrop: 0.19, high: 0.84, wide: 0.5, thick: 0.006, broad: 0, mount: 0, shows: 'poster' },
  };
  const building = readBuilding(SCHOOL),
    room = building.rooms.find(r => r.name === 'studio'),
    floor = buildCell(
      building,
      building.cells.find(c => c.id === room.cell),
    ).floors.get(room.id),
    lights = lampPlaces(room, ceilingParts(building, room, floor)),
    prints = dressRoom(building, room, floor, { rules: [rule] });
  assert.ok(lights.length && prints.length > 3);
  for (const { x, y, z, told } of prints) {
    const into = new GeometryBuilder();
    buildThing(into, 'framedPicture', told);
    const { low, high } = boundsOf(into);
    assert.ok(Math.abs(high[1]) < 1e-6 && Math.abs(low[1] + pictureSpace(told).high) < 1e-6, JSON.stringify({ low, high }));
    assert.ok(y + low[1] > 2.1);
    assert.ok(low[2] < -0.003 && high[2] > 0.003);
    for (const lamp of lights)
      assert.ok(Math.abs(lamp.x - x) > (lamp.long + told.wide) / 2 || Math.abs(lamp.z - z) > (lamp.wide + pictureSpace(told).deep) / 2);
  }
});

test('a full pin board tries a smaller format instead of leaving room for it unused', () => {
  // A tall page and a short one fit in either order. Two tall ones never fit.
  const sizes = [
    [0.594, 0.841],
    [0.594, 0.42],
  ];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { board } = buildThing(new GeometryBuilder(), 'pinUpWall', { wide: 0.68, high: 1.42, full: 1, sizes, seed });
    assert.ok(board.sheets.length >= 2, `seed ${seed}`);
    for (const { at, wide, high } of board.sheets) {
      const [, y] = at.elements.slice(12);
      assert.ok(wide <= 0.594 && y - high / 2 >= 0 && y + high / 2 <= 1.42);
    }
  }
});
