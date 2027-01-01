/** The insides of the dormitories: every room whole, every one reached from the front door, no wall before a window, and people only where there are rooms and seats. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS } from '../examples/bilkent/buildings.js';
import { DORMS_INDOORS, DORMS_MOST, DORMS_STAFF } from '../examples/bilkent/dorms/life-inside.js';
import { DORM_PART } from '../examples/bilkent/dorms/life.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';

const HOUSES = Object.entries(BUILDINGS)
  .filter(([file]) => file.startsWith('yurt-'))
  .map(([file, plan]) => ({ file, building: readBuilding(plan.default) }));

test('the dormitories share the same number of places indoors and out', () => {
  assert.deepEqual(HOUSES.map(({ file }) => file).sort(), Object.keys(DORMS_MOST).sort());
  assert.equal(
    Object.values(DORMS_MOST).reduce((sum, count) => sum + count, DORM_PART.count),
    210,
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
    for (const { storey, look } of DORMS_STAFF[file])
      assert.ok(building.storeys[storey].rooms.some(({ name }) => name === (look === 'server' ? 'counter' : 'hall')));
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

test('the outer windows of the residences sit within the wall', () => {
  for (const { file, building } of HOUSES)
    for (const { kind, thick, holes, a } of building.walls) {
      if (kind !== 'outer') continue;
      for (const hole of holes)
        if (hole.kind === 'window') assert.ok((hole.sunk ?? 0.18) < thick, `${file} ${building.rooms[a].name}: pane behind the wall`);
    }
});

test('the entrance of 69 and the passage in the café meet in the same place', () => {
  const across = (file, entrance) => {
    const { building } = HOUSES.find(house => house.file === file),
      { at, turn, y } = building,
      door = building.doors.find(way => way.name === entrance),
      x = door.x + (door.nx * door.wall.thick) / 2,
      z = door.z + (door.nz * door.wall.thick) / 2;
    assert.ok(!door.barred && door.wide >= 1.9);
    return [at[0] + x * Math.cos(turn) + z * Math.sin(turn), y + door.y, at[1] - x * Math.sin(turn) + z * Math.cos(turn)];
  };
  const a = across('yurt-69', 'main'),
    b = across('yurt-kantini', 'residence');
  assert.ok(Math.hypot(...a.map((n, i) => n - b[i])) < 0.04);
});

test('the yellow dormitories have a basement, a mezzanine and six floors of four triple rooms each', () => {
  const row = HOUSES.filter(({ file }) => /^yurt-7[1-4]$/.test(file));
  assert.equal(row.length, 4);
  for (const { file, building } of row) {
    assert.ok(building.storeys[0].rooms.some(room => room.name === 'games'));
    assert.equal(
      building.storeys[1].rooms.some(room => room.name === 'office'),
      file === 'yurt-73',
    );
    for (const use of ['study', 'tv', 'cafeteria', 'kitchen']) assert.ok(building.storeys[2].rooms.some(room => room.name === use));
    const floors = building.storeys.slice(3);
    assert.equal(floors.length, 6);
    for (const { rooms } of floors) {
      const bedrooms = rooms.filter(({ told }) => told.serves === 'bedroom');
      assert.equal(bedrooms.length, 4, file);
      for (const room of bedrooms) {
        assert.equal(room.told.use.filter(({ thing }) => thing === 'drawerBed').length, 3, room.name);
        const windows = building.walls.filter(wall => wall.a === room.id && wall.b === null && wall.holes.length);
        assert.equal(windows.length, 1, room.where);
        const [wall] = windows;
        assert.ok(wall.from[1] === wall.to[1] && [-15, 0].includes(wall.from[1]), room.where);
        assert.ok(wall.holes[0].u1 - wall.holes[0].u0 > 0.7, room.where);
      }
    }
  }
});

test('the cafe serves meals from its own kitchen and the cleaner takes clothes at a counter', () => {
  for (const [file, uses] of Object.entries({
    'yurt-69': { cleaner: ['plainCounter', 'laundryTower', 'clothesRail'] },
    'yurt-kantini': {
      dining: ['footTable', 'shellChair'],
      counter: ['warmCounter', 'cakeCounter', 'drinksCabinet', 'till', 'shadeLamp'],
      kitchen: ['busyStove', 'extractHood', 'steelTable', 'steelSink', 'refrigerator'],
      scullery: ['hoodWasher', 'trayTrolley'],
    },
  })) {
    const { building } = HOUSES.find(house => house.file === file);
    for (const [name, things] of Object.entries(uses)) {
      const room = building.rooms.find(part => part.name === name),
        cell = building.cells.find(part => part.rooms.includes(room)),
        { floors } = buildCell(building, cell),
        { fits } = fitRoom(building, room, floors.get(room.id), { detail: 2, isMarked: true }),
        names = new Set(fits.flatMap(({ marks }) => marks.map(mark => mark.name)));
      for (const thing of things) assert.ok(names.has(thing), `${file} ${name} needs ${thing}`);
    }
  }
});

test('each yellow house opens through the numbered recess facing the street', () => {
  for (const { file, building } of HOUSES.filter(({ file }) => /^yurt-7[1-4]$/.test(file))) {
    const plan = BUILDINGS[file].default,
      outer = building.doors.filter(door => door.isOuter),
      [door] = outer;
    assert.equal(outer.length, 1, file);
    assert.equal(door.name, 'main');
    assert.ok(!door.barred && door.nz < -0.99 && door.nx * Math.cos(plan.turn) + door.nz * Math.sin(plan.turn) > 0.98, file);
    const z = door.z + (door.nz * door.wall.thick) / 2;
    assert.ok(Math.abs(z + 13.7) < 0.001 && Math.abs(door.x - 11.4) < 0.001, file);
    assert.equal(door.leaves, 2);
    assert.equal(door.look.handle, 'pull');
    assert.equal(door.glazed.across, 4);
    assert.ok(!plan.around.things.some(t => t.thing === 'glazedEntrance'));
    const number = plan.around.things.find(t => t.thing === 'wallName'),
      [[x, face, yaw]] = number.places;
    assert.equal(number.letters.text, file.slice(-2));
    assert.ok(Math.abs(x - door.x) < 0.01 && Math.cos(yaw) < -0.99);
    assert.ok(Math.abs(z - face - door.wall.front.words.piers.out) < 0.015);
    assert.ok(number.y > door.high);
    const side = building.fronts.find(f => f.from[0] === 7.6 && f.from[1] === -15),
      window = side.holes.find(hole => hole.kind === 'window' && hole.v0 > 0 && hole.v0 < 1.2);
    assert.deepEqual(window.panes, [3, 1], file);
    assert.ok(window.u1 - window.u0 > 2 && window.u0 > 7.6 - 6.65, file);
    const hall = building.storeys[1].rooms.find(room => room.name === 'hall'),
      desk = hall.told.things.find(t => t.thing === 'receptionDesk'),
      [[dx, dz]] = desk.places,
      [[gx, gz]] = DORMS_STAFF[file][0].spots;
    assert.ok(dz < -7.3 && gz < -7.3 && gx < dx && Math.abs(gz - dz) < desk.wide / 2, file);
  }
});

test('neighbouring residences have distinct shared kitchens, laundries and study rooms', () => {
  const necessities = new Map([
    ['sharedKitchen', 'kitchenCounter'],
    ['laundry', 'laundryTower'],
    ['studyHall', 'tubeTable'],
  ]);
  const previous = new Map();
  for (const { file, building } of HOUSES)
    for (const cell of building.cells) {
      const shared = cell.rooms.filter(({ told }) => necessities.has(told.use));
      if (!shared.length) continue;
      const { floors } = buildCell(building, cell);
      for (const room of shared) {
        const { fits, seats } = fitRoom(building, room, floors.get(room.id), { detail: 2, isMarked: true }),
          items = fits.flatMap(({ marks }) => marks),
          use = room.told.use,
          key = [room.storey, room.name, use].join('/'),
          required = items.find(({ name }) => name === necessities.get(use));
        assert.ok(required, file + ' ' + key);
        const last = previous.get(key);
        if (last) {
          assert.notEqual(required.told.seed, last.seed, file + ' repeats ' + last.file + ' ' + key);
          if (use === 'studyHall') assert.notDeepEqual(seats, last.seats, file + ' repeats the chairs of ' + last.file + ' ' + key);
        }
        previous.set(key, { file, seed: required.told.seed, seats });
      }
    }
  for (const use of necessities.keys())
    assert.ok(
      [...previous.keys()].some(key => key.endsWith('/' + use)),
      use,
    );
});
