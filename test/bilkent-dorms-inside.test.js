/** The insides of the dormitories: every room whole, every one reached from the front door, no wall before a window, and people only where there are rooms and seats. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS } from '../examples/bilkent/buildings.js';
import { DORMS_INDOORS, DORMS_MOST, DORMS_STAFF } from '../examples/bilkent/dorms/life-inside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';

const HOUSES = Object.entries(BUILDINGS)
  .filter(([file]) => file.startsWith('yurt-'))
  .map(([file, plan]) => ({ file, building: readBuilding(plan.default) }));

test('all open dormitories share the original 49 indoor places, including the four guards', () => {
  assert.deepEqual(HOUSES.map(({ file }) => file).sort(), Object.keys(DORMS_MOST).sort());
  assert.equal(
    Object.values(DORMS_MOST).reduce((sum, count) => sum + count, 0),
    49,
  );
});

test('every room of theirs has what it is for', () => {
  for (const { file, building } of HOUSES)
    for (const cell of building.cells) {
      const { floors } = buildCell(building, cell);
      for (const room of cell.rooms.filter(({ told }) => told.use))
        assert.deepEqual(
          fitRoom(building, room, floors.get(room.id), { detail: 2 }).missing,
          [],
          `${file}, storey ${room.storey}, ${room.name}`,
        );
    }
});

test('whoever lives in a room of theirs has a bed, a desk, a chair and a wardrobe there', () => {
  for (const { file, building } of HOUSES)
    for (const cell of building.cells) {
      const { floors } = buildCell(building, cell);
      for (const room of cell.rooms.filter(({ told }) => told.serves === 'bedroom')) {
        const { fits } = fitRoom(building, room, floors.get(room.id), { detail: 2, isMarked: true }),
          names = fits.flatMap(({ marks }) => marks.map(({ name }) => name)),
          sleepers = room.told.use.filter(({ thing }) => thing === 'drawerBed').length;
        for (const thing of ['drawerBed', 'deskRun', 'swivelChair', 'wardrobe'])
          assert.equal(names.filter(name => name === thing).length, sleepers, `${file} ${room.name}: ${thing}`);
        assert.ok(names.includes('curtain'), `${file} ${room.name} has a curtain`);
      }
    }
});

test('one comes from the front door into every room of every floor', () => {
  for (const { file, building } of HOUSES) {
    const { rooms, doors, walls, stairs } = building,
      ways = new Map(rooms.map(({ id }) => [id, []])),
      join = (a, b) => ways.has(a) && ways.has(b) && (ways.get(a).push(b), ways.get(b).push(a));
    for (const { a, b, barred } of doors) if (!barred) join(a, b);
    for (const { a, b, kind } of walls) if (kind === 'open') join(a, b);
    for (const { room, above } of stairs) join(room?.id ?? room, above?.id ?? above);
    const main = doors.find(({ name }) => name === 'main'),
      seen = new Set([main.a ?? main.b, main.b ?? main.a].filter(id => ways.has(id)));
    for (const id of seen) for (const next of ways.get(id)) seen.add(next);
    const shut = rooms.filter(({ id, name }) => !seen.has(id) && name !== 'rooms');
    assert.deepEqual(shut.map(({ name, storey }) => `${storey}/${name}`), [], file); // prettier-ignore
  }
});

test('whoever is in them is told a room that is there', () => {
  for (const { file, building } of HOUSES) {
    for (const { storey, room } of DORMS_INDOORS[file])
      assert.ok(
        building.storeys[storey].rooms.some(({ name }) => name === room),
        `${file} ${storey} ${room}`,
      );
    for (const { storey } of DORMS_STAFF[file]) assert.ok(building.storeys[storey].rooms.some(({ name }) => name === 'hall'));
  }
});

test('no washing dries in any room of theirs', () => {
  for (const { file, building } of HOUSES)
    for (const { name, storey, told } of building.rooms)
      assert.ok(
        !JSON.stringify([told.use, told.things]).includes('clothesHorse'),
        `${file}, storey ${storey}, ${name}: a rack with washing`,
      );
});
