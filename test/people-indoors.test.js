import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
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

test('whoever comes to a table together sits at one table, across it, and never back to back', () => {
  const canteen = readBuilding({
      ...{ name: 'Canteen', at: [0, 0], turn: 0.3, y: 0, outline: [[0, 0], [0, 14], [16, 14], [16, 0]] }, // prettier-ignore
      storeys: [
        {
          height: 4,
          rooms: {
            ...{ name: 'hall', doors: [{ at: [8, 14], wide: 1.4 }] },
            use: [{ thing: 'footTable', along: [0.5, 0.5], rows: [4, 4], beside: 0.8, aisle: 1, seats: 'tubChair', sides: 2 }],
          },
        },
      ],
    }),
    [{ stays, manners }] = peopleIndoors(canteen, [{ room: 'hall', does: 'eat', share: 1 }], { seed: 4 }),
    inTwos = stays.filter(({ spots }) => spots.length > 1),
    before = ({ x, z, yaw }, by) => [x + Math.sin(yaw) * by, z + Math.cos(yaw) * by];
  assert.ok(inTwos.length > 5, `${inTwos.length} of ${stays.length} are for two or three`);
  for (const { spots } of inTwos) {
    const [[ax, az], [bx, bz]] = spots.map(spot => before(spot, 0.75));
    assert.ok(Math.hypot(ax - bx, az - bz) < 0.7, 'they look at one table');
  }
  // and those who come go by as many together as there are places for
  assert.ok(Math.abs(manners.together[0] - (stays.length - inTwos.length) / stays.length) < 1e-9);
});
