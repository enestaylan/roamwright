import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { createPlacePeople } from '../motion/towns/place-people.js';

const building = readBuilding({
    name: 'School',
    at: [50, -20],
    turn: 0.6,
    y: 2,
    outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
    storeys: [
      {
        height: 3.4,
        rooms: {
          cut: 'z',
          at: [9],
          parts: [
            { name: 'class', use: 'classroom', doors: [{ to: 'passage', along: 0.2 }] },
            { name: 'passage', doors: [{ at: [0, 10.5], wide: 1.4 }, { at: [18, 10.5], wide: 1.4 }] }, // prettier-ignore
          ],
        },
      },
    ],
  }),
  rows = [
    { room: 'class', does: 'lecture', share: 0.6, hours: [[9, 0], [9.1, 1], [10, 1], [10.1, 0]] }, // prettier-ignore
    { does: 'pass', many: 10 },
  ],
  [options] = peopleIndoors(building, rows, { seed: 2 });

test('the seats of a room are where its chairs stand, by parties that sit side by side', () => {
  const spots = options.stays.flatMap(({ spots: own }) => own);
  assert.ok(spots.length > 10, `${spots.length} seats`);
  for (const { spots: own } of options.stays) assert.ok(own.length <= 3);
  for (const spot of spots) {
    // in the building's own frame
    const [dx, dz] = [spot.x - 50, spot.z + 20],
      [x, z] = [dx * Math.cos(0.6) - dz * Math.sin(0.6), dx * Math.sin(0.6) + dz * Math.cos(0.6)];
    assert.ok(x > 0 && x < 18 && z > 0 && z < 9, `${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(Math.abs(spot.y - 2) < 0.1);
  }
});

test('they sit in the room while it is their hour and leave it after, and walk in nothing that stands there', () => {
  const people = createPlacePeople({ ...options, hour: 9.5 });
  assert.ok(people.told().staying > 5, `${people.told().staying} of ${options.count} sit there`);
  for (let i = 0; i < 6000; i++) {
    people.update(1 / 20, 10.2);
    for (const { ax, az, speed, out } of people.figures)
      if (out === 1 && speed > 0.2) assert.ok(options.isFree(ax, az), `${ax.toFixed(1)}, ${az.toFixed(1)}`);
  }
  assert.equal(people.told().staying, 0);
});

test('a row that names no room, or nothing anybody does, is told of', () => {
  assert.throws(() => peopleIndoors(building, [{ room: 'cellar', does: 'work' }]), /no room "cellar"/);
  assert.throws(() => peopleIndoors(building, [{ room: 'class', does: 'juggle' }]), /juggle/);
});

test('the topmost storey is come to by the stair that ends on it, above a hall through two storeys too', () => {
  const passage = { name: 'passage', doors: [] },
    house = readBuilding({
      name: 'School of two storeys',
      outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: { cut: 'z', at: [9], parts: [{ name: 'hall', doors: ['passage'] }, { ...passage, doors: [{ at: [0, 10.5], wide: 1.4 }] }] },
          stairs: [{ area: [8, 9.4, 14, 11.6], up: '+x', wide: 1.2 }],
        },
        {
          height: 3.4,
          rooms: { cut: 'z', at: [9], parts: [{ cut: 'x', at: [9], parts: [{ name: 'void', over: 'hall' }, { name: 'class', use: 'classroom', doors: ['passage'] }] }, passage] },
        },
      ],
    }), // prettier-ignore
    [upper] = peopleIndoors(house, [{ storey: 1, room: 'class', does: 'lecture' }]);
  assert.ok(upper.count > 4 && upper.heightAt(0, 0) === 3.4);
  assert.equal(upper.doors.length, 1);
  const [{ x, z }] = upper.doors;
  assert.ok(x > 7 && x < 15 && z > 9 && z < 12, `at ${x}, ${z}`);
});

test('one sits on whatever has a seat: on the high stool of a bench and on a chair as on a moulded shell', () => {
  for (const thing of ['highStool', 'chair', 'armchair', 'shellChair']) {
    const room = startRoom('here', { x: 0, z: 0 });
    furnish(room, thing, { x: 2, z: 1, yaw: 0.5 });
    assert.equal(room.seats.length, 1, thing);
    const [{ x, y, z, yaw }] = room.seats;
    assert.ok(Math.hypot(x - 2, z - 1) < 0.2 && y > 0.3 && y < 0.8 && Math.abs(yaw - 0.5) < 1e-6, thing);
  }
});

test('some stand where they are told, and walk along the aisles between what is there', () => {
  const shop = readBuilding({
      name: 'Shop',
      turn: 0.4,
      outline: [[0, 0], [0, 10], [12, 10], [12, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: {
            name: 'hall',
            things: [{ thing: 'counter', wide: 6, places: [[6, 5, 0]] }], // right across its middle
            doors: [{ at: [3, 10] }, { at: [9, 10] }],
          },
        },
      ],
    }),
    [told] = peopleIndoors(shop, [
      { room: 'hall', does: 'wait', stands: [[6, 3.8, 0], [4, 3.8, 0]], share: 1, aisles: [[[1.5, 3], [10.5, 3]], [[1.5, 3], [1.5, 8.5], [10.5, 8.5], [10.5, 3]]] }, // prettier-ignore
      { does: 'pass', many: 3 },
    ]);
  assert.equal(told.stays.length, 2);
  assert.ok(told.stays.every(({ rest }) => rest === 'wait'));
  assert.equal(told.count, 5);
  const people = createPlacePeople({ ...told, hour: 12 });
  let stood = 0;
  for (let i = 0; i < 4000; i++) {
    people.update(1 / 20, 12);
    stood = Math.max(stood, people.told().staying);
    for (const { ax, az, speed, out } of people.figures) if (out === 1 && speed > 0.2) assert.ok(told.isFree(ax, az));
  }
  assert.ok(stood > 0);
});
