/** A residence told as a table: its rows of bedrooms, the uses that change by floor, its passages and the finish of a room by its use. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { residenceHouse, residenceRooms, windowsAlong } from '../geometry/premises/residence-plan.js';
import { shellPlan } from '../geometry/premises/shell-plan.js';

const WALL = [6, 7],
  MIDDLES = [1.5, 4.5, 7.5, 10.5],
  TILES = { floor: { surface: 'flags' } },
  shell = shellPlan({
    ...{ name: 'Hostel', at: [0, 0], turn: 0, y: 0, outline: [[0, 0], [0, 7], [12, 7], [12, 0]] },
    front: { wall: { surface: 'render' }, windows: null },
    fronts: [{ near: WALL, windows: { at: MIDDLES.map(at => ({ at })), width: 1, sill: 0.9, head: 2.1 } }],
    doors: [[0, 1]],
    storeys: [{ height: 3 }, { height: 3 }, { height: 3 }],
  }), // prettier-ignore
  floor = {
    ...{ cut: 'z', at: [2.4] },
    parts: [
      {
        ...{ cut: 'x', at: [8] },
        parts: [
          { ground: { name: 'way', opens: ['shared'], doors: [{ at: [0, 1] }] }, above: { name: 'way', opens: ['shared'] } },
          { name: 'shared', uses: ['studyHall', 'sharedKitchen'] },
        ],
      },
      { row: 'x', lines: { wall: WALL, from: 0, to: 12 }, window: 7, walk: 2.4, to: 'way', first: 1, last: { doors: ['shared'] } },
    ],
  },
  house = { shell, bedrooms: { most: 1 }, looks: { sharedKitchen: TILES } };

test('a shell tells where the windows of a wall are, and what is no wall of it is said', () => {
  assert.deepEqual(
    windowsAlong(shell, WALL, 'x').toSorted((a, b) => a - b),
    MIDDLES,
  );
  assert.throws(() => windowsAlong(shell, [0, 3.5], 'z'), /No wall with windows/);
});

test('rooms are numbered by their floor, uses change from floor to floor and bring their finish', () => {
  const [ground, first, second] = [0, 1, 2].map(level => residenceRooms(floor, { ...house, floor: level })),
    sharedOf = rooms => rooms.parts[0].parts[1];
  assert.deepEqual(ground.parts[1].parts.map(({ name }) => name), ['101', '102', '103', '104']);
  assert.deepEqual(first.parts[1].parts.map(({ name }) => name), ['201', '202', '203', '204']);
  assert.deepEqual(ground.parts[1].at, [3, 6, 9]);
  assert.deepEqual([ground, first, second].map(rooms => sharedOf(rooms).use), ['studyHall', 'sharedKitchen', 'studyHall']);
  assert.equal(sharedOf(first).floor, TILES.floor);
  assert.equal(sharedOf(ground).floor, undefined);
  assert.deepEqual(first.parts[0].parts[0].sides, { shared: 'open' });
  assert.deepEqual(ground.parts[1].parts.at(-1).doors, ['shared']);
}); // prettier-ignore

test('a row of one is a room and no cut', () => {
  const one = residenceRooms({ row: 'x', lines: [0, 3], window: 7, walk: 2.4, to: 'way', first: 9 }, { ...house, floor: 0 });
  assert.equal(one.name, '109');
});

test('the whole house can be read, with a stair from every floor but the last', () => {
  const stair = { area: [8.5, 0.3, 11.7, 2.1], up: '+x', wide: 0.9 },
    plan = residenceHouse(shell, { ...house, floors: [floor, floor, floor], stairs: [stair] });
  assert.deepEqual(plan.storeys.slice(-3).map(({ stairs }) => stairs?.length ?? 0), [1, 1, 0]);
  const names = readBuilding(residenceHouse(shell, { ...house, floors: [floor, floor, floor] })).cells.flatMap(({ rooms }) => rooms.map(({ name }) => name));
  for (const name of ['101', '204', '303']) assert.ok(names.includes(name), name);
}); // prettier-ignore

test('a residence keeps its furnishing seed separate from the shared style', () => {
  const style = { lamps: null },
    floors = [floor, floor, floor],
    make = seed => residenceHouse(shell, { ...house, floors, seed, more: { style } });
  const first = make(11);
  assert.equal(make(12).style.furnishingSeed, 12);
  assert.equal(first.style.furnishingSeed, 11);
  assert.deepEqual(make().style, { lamps: null });
  assert.equal(make(0).style.furnishingSeed, 0);
  assert.equal(residenceHouse(shell, { ...house, floors, seed: 5 }).style.furnishingSeed, 5);
});
