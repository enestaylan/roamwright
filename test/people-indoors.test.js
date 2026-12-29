import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { shareAt } from '../motion/towns/place-hours.js';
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

test('between two lessons more go along the corridors, and to an upper storey they come by its stairs', () => {
  const upper = readBuilding({
      name: 'School',
      outline: [[0, 0], [0, 6], [18, 6], [18, 0]], // prettier-ignore
      storeys: [
        { height: 3.4, rooms: { name: 'hall', doors: [{ at: [0, 3], wide: 1.4 }] }, stairs: [{ area: [6, 1.5, 11, 3], up: '+x' }] },
        { height: 3.4, rooms: { name: 'landing' } },
      ],
    }),
    [there] = peopleIndoors(upper, [{ storey: 1, does: 'pass', many: 20, hours: [[9, 0.2], [9.8, 0.2], [9.9, 1], [10, 0.2]] }]); // prettier-ignore
  assert.equal(there.count, 20);
  assert.ok(there.doors.length >= 1, 'nobody can come up');
  assert.ok(Math.abs(shareAt(there.day.out, 9.5) - 0.2) < 1e-6 && Math.abs(shareAt(there.day.out, 9.9) - 1) < 1e-6);
});

test('a row that names no room, or nothing anybody does, is told of', () => {
  assert.throws(() => peopleIndoors(building, [{ room: 'cellar', does: 'work' }]), /no room "cellar"/);
  assert.throws(() => peopleIndoors(building, [{ room: 'class', does: 'juggle' }]), /juggle/);
});

test('two houses on one storey have their own people, and one goes out of a house of one door by that door', () => {
  const parted = readBuilding({
      name: 'Row',
      outline: [[0, 0], [0, 10], [20, 10], [20, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.4,
          rooms: {
            cut: 'x',
            at: [10],
            parts: [
              { name: 'clinic', use: 'classroom', doors: [{ at: [5, 10] }] },
              { name: 'cafe', use: 'classroom', doors: [{ at: [15, 10] }] },
            ],
          },
        },
      ],
    }),
    parts = peopleIndoors(parted, [{ room: 'clinic', does: 'wait' }, { room: 'cafe', does: 'eat', share: 0.3 }], { seed: 1 }); // prettier-ignore
  assert.equal(parts.length, 2);
  for (const part of parts) {
    assert.equal(part.doors.length, 2);
    assert.ok(createPlacePeople({ ...part, hour: 12 }).told().staying > 0);
    assert.ok(part.stays.every(({ spots: [{ x }] }) => x < 10 === part.doors[0].x < 10));
  }
});
