import assert from 'node:assert/strict';
import test from 'node:test';
import plans from '../examples/bilkent/buildings/sn-sl.js';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { PAGES } from '../examples/bilkent/pages.js';
import { groups, places, views } from '../examples/bilkent/place.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { houseJobs } from '../motion/towns/house-people.js';
import { createPlaceAddresses } from '../runtime/pages/place-addresses.js';

const [SN, SL] = plans.map(readBuilding);

test('the tiled ridge of SN runs north to south and the longer ridge of SL runs across it', () => {
  for (const { roof, name } of [SN, SL]) {
    assert.equal(roof.kind, 'pitched');
    assert.equal(roof.surface, 'pantiles');
    const [wing] = roof.parts;
    const span = axis => {
      const values = wing.map(point => point[axis]);
      return Math.max(...values) - Math.min(...values);
    };
    assert.ok(name === 'SN' ? span(1) > span(0) : span(0) > span(1), name);
  }
});

function fitted(building, name, storey = 0) {
  const room = building.storeys[storey].rooms.find(each => each.name === name),
    cell = building.cells.find(each => each.rooms.includes(room)),
    { floors } = buildCell(building, cell),
    { seats, fits } = fitRoom(building, room, floors.get(room.id), { isMarked: true });
  return { seats, things: fits.flatMap(({ marks }) => marks.map(mark => mark.name)) };
}

// The rooms of a storey one comes to from its hall, by doors and by sides that stand open.
function reached({ doors, walls }, rooms) {
  const ids = new Set(rooms.map(room => room.id)),
    ways = [...doors, ...walls.filter(wall => wall.kind === 'open')].filter(({ a, b }) => ids.has(a) && ids.has(b)),
    found = new Set([rooms.find(room => room.name === 'hall').id]);
  for (let before = 0; before < found.size; ) {
    before = found.size;
    for (const { a, b } of ways) if (found.has(a) || found.has(b)) found.add(a).add(b);
  }
  return rooms.filter(room => found.has(room.id));
}

test('every room of SN and SL is reached from the hall of its floor, and a stair joins the floors', () => {
  for (const building of [SN, SL]) {
    assert.equal(building.storeys.length, 2);
    assert.equal(building.stairs.length, 1);
    assert.ok(building.doors.every(door => !door.barred));
    for (const { rooms } of building.storeys)
      assert.deepEqual(
        reached(building, rooms).map(room => room.name),
        rooms.map(room => room.name),
      );
  }
});

test('SL has a second door where the path from SA ends at its wall', () => {
  const lobby = SL.rooms.find(room => room.name === 'sideHall');
  assert.ok(SL.doors.some(door => door.name === 'side' && [door.a, door.b].includes(lobby.id)));
});

test('the laboratories and classrooms have what their work needs', () => {
  for (const [building, name, storey, seats, needs] of [
    [SN, 'wetLab', 0, 4, ['wetBench', 'labSink', 'drenchShower']],
    [SN, 'openLab', 0, 4, ['fumeCupboard', 'labIsland']],
    [SN, 'seminar', 1, 10, ['whiteboard', 'lectern']],
    [SL, 'physics', 0, 20, ['socketBench', 'oscilloscope', 'whiteboard', 'glassCabinet']],
    [SL, 'chemistry', 0, 20, ['fumeCupboard', 'labIsland', 'drenchShower']],
    [SL, 'lessons', 0, 30, ['whiteboard', 'rollScreen', 'coatRail']],
    [SL, 'computers', 1, 20, ['computerPlace', 'rollScreen']],
  ]) {
    const room = fitted(building, name, storey);
    assert.ok(room.seats.length >= seats, `${building.name} ${name}: ${room.seats.length} seats`);
    for (const thing of needs) assert.ok(room.things.includes(thing), `${building.name} ${name}: ${thing}`);
  }
});

test('both houses are lived in without a crowd, with a lesson in SN and in two of SL’s four classrooms', () => {
  for (const [name, lessons] of [
    ['sn', 1],
    ['sl', 2],
  ]) {
    const house = HOUSES_READ.find(each => each.name === name),
      told = houseJobs(HOUSES_READ)['people indoors'](name);
    assert.equal(told.flatMap(({ posts = [] }) => posts).length, lessons, name);
    const people = told.reduce((sum, group) => sum + group.count, 0);
    assert.ok(people > 0 && people <= house.most, `${name}: ${people} people`);
  }
});

test('each has a page at its own address and a view of its main door', () => {
  const addresses = createPlaceAddresses([...places, ...groups]);
  for (const [at, slug] of ['sn', 'sl'].entries()) {
    assert.equal(PAGES.places.filter(row => row.slug === slug).length, 1);
    const place = addresses.find(`location/${slug}`),
      view = views.find(row => row.place === place.name);
    assert.equal(place.name, slug.toUpperCase());
    assert.deepEqual([view.look[0], view.look[2]], plans[at].at);
  }
});
