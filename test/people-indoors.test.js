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

const STUDIO = readBuilding({
  name: 'Studio',
  outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
  storeys: [
    { height: 3.4, rooms: { cut: 'z', at: [9], parts: [
      { cut: 'x', at: [9], parts: [
        { name: 'show', use: 'gallery', doors: ['corridor'] },
        { name: 'gym', use: 'gym', doors: ['corridor'] },
      ] },
      { name: 'corridor', use: 'studyCorridor', doors: [{ at: [0, 10.5] }] },
    ] } },
  ],
}); // prettier-ignore

test('they stand before what is shown, run on belts, serve at a place of their own and queue before it', () => {
  const [told] = peopleIndoors(STUDIO, [
      { room: 'show', does: 'look', share: 1 },
      { room: 'gym', does: 'run', share: 1 },
      { room: 'corridor', does: 'make', spots: [[8, 11, Math.PI]], many: 1, busy: 20 },
      { room: 'corridor', line: [[8, 10], [11, 10]], serves: 10, many: 3 }, // prettier-ignore
      { does: 'pass', many: 4 },
    ]),
    rests = new Set(told.stays.map(({ rest }) => rest));
  assert.deepEqual([...rests].sort(), ['look', 'make', 'run']);
  assert.ok(told.doors.length >= 2, 'the only door is gone in at and out by');
  const people = createPlacePeople(told);
  people.update(1 / 20, 12);
  assert.ok(people.figures.some(({ play }) => play?.as === 'make'));
  for (let i = 0; i < 2400; i++) people.update(1 / 20, 12);
  const running = people.figures.filter(({ speed, ground, out }) => out === 1 && speed > 1.9 && ground > 0.1);
  assert.ok(running.length > 0, 'somebody runs on a belt');
  const [one] = running,
    [x, z] = [one.ax, one.az];
  people.update(1 / 20, 12);
  assert.ok(Math.hypot(one.ax - x, one.az - z) < 1e-6, 'and stays where the belt is');
});

test('who dozes keeps a seat apart, and nobody else is given it', () => {
  const [told] = peopleIndoors(building, [
      { room: 'class', does: 'lecture', share: 1 },
      { room: 'class', does: 'doze', many: 2 },
      { does: 'pass', many: 2 },
    ]),
    asleep = told.stays.filter(({ at }) => at.doze);
  assert.equal(asleep.length, 2);
  for (const { spots: [own] } of asleep)
    assert.equal(told.stays.flatMap(({ spots }) => spots).filter(({ x, z }) => x === own.x && z === own.z).length, 1);
}); // prettier-ignore
