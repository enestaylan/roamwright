import assert from 'node:assert/strict';
import test from 'node:test';
import plan from '../examples/bilkent/buildings/ab.js';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { PAGES } from '../examples/bilkent/pages.js';
import { groups, places, views } from '../examples/bilkent/place.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { houseJobs } from '../motion/towns/house-people.js';
import { createPlaceAddresses } from '../runtime/pages/place-addresses.js';

const building = readBuilding(plan);

function fitted(name) {
  const room = building.storeys[0].rooms.find(each => each.name === name),
    cell = building.cells.find(each => each.rooms.includes(room)),
    { floors } = buildCell(building, cell),
    { seats, fits, solids } = fitRoom(building, room, floors.get(room.id), { isMarked: true }),
    things = fits.flatMap(({ marks }) => marks.map(mark => mark.name));
  return { things, seats, solids };
}

test('AB has a clear way across the entrance to the lift, with both wings and the stair off each landing', () => {
  const { storeys, stairs, lifts, doors, walls } = building;
  assert.equal(storeys.length, 5);
  assert.equal(stairs.length, 4);
  assert.ok(doors.every(door => !door.barred));
  for (const { index, rooms } of storeys) {
    const hall = rooms.find(room => room.name === 'hall'),
      { door } = lifts[0].stops[index];
    assert.ok([door.a, door.b].includes(hall.id));
    for (const wing of ['north', 'south']) {
      const corridor = rooms.find(room => room.name === wing);
      assert.ok(walls.some(({ kind, a, b }) => kind === 'open' && [a, b].includes(hall.id) && [a, b].includes(corridor.id)));
      assert.equal(doors.filter(({ a, b }) => [a, b].includes(corridor.id)).length, 6);
    }
  }
  const { things, solids } = fitted('hall');
  assert.ok(things.includes('noticeBoard'));
  for (const { points, y0, y1 } of solids)
    if (y1 > 0.1 && y0 < 2)
      assert.ok(
        points.every(([x, z]) => x < -14.3 || Math.abs(z) >= 0.7),
        JSON.stringify(points),
      );
});

test('the north corridor has room plates, desks at the windows and a working tea room', () => {
  const { things } = fitted('north');
  assert.equal(things.filter(name => name === 'roomSign').length, 6);
  const office = fitted('eastOffice'),
    tea = fitted('tea');
  assert.ok(office.seats.some(seat => seat.thing === 'swivelChair' && seat.desk > 0));
  for (const thing of ['kitchenCounter', 'teaUrn', 'refrigerator']) assert.ok(tea.things.includes(thing), thing);
});

test('half the seminar rooms have a teacher with space to stand before the desks', () => {
  const room = fitted('seminarNorth');
  for (const thing of ['whiteboard', 'rollScreen']) assert.ok(room.things.includes(thing), thing);
  assert.ok(room.seats.filter(seat => seat.desk > 0).length >= 8);
  const groups = houseJobs(HOUSES_READ)['people indoors']('ab'),
    house = HOUSES_READ.find(each => each.name === 'ab'),
    seminars = building.rooms.filter(each => each.told.serves === 'seminarRoom'),
    lessons = groups.flatMap(({ posts = [] }) => posts);
  assert.equal(seminars.length, 4);
  assert.equal(lessons.length, 2);
  assert.ok(lessons.every(({ look, spots }) => house.teachers[look] && spots.length));
  assert.ok(groups.reduce((sum, group) => sum + group.count, 0) <= house.most);
  for (const { y } of building.storeys) assert.ok(groups.some(group => group.floor === building.y + y && group.count > 0));
});

test('AB has a single page at its own address and a view looking towards its mapped entrance', () => {
  const addresses = createPlaceAddresses([...places, ...groups]);
  const pages = PAGES.places.filter(row => row.slug === 'ab');
  assert.equal(pages.length, 1);
  const place = addresses.find('location/ab'),
    view = views.find(row => row.place === 'AB');
  assert.equal(place.name, 'AB');
  assert.deepEqual([view.look[0], view.look[2]], plan.at);
});
