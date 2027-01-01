import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHousePeople } from '../motion/towns/house-people.js';
import { createLatePeople } from '../motion/towns/late-people.js';
import { createPlacePeople, PLACE_PEOPLE } from '../motion/towns/place-people.js';

const PLACE = { ways: [{ line: [[0, 0], [20, 0]] }], doors: [{ x: 0, z: 0, yaw: 1.6 }, { x: 20, z: 0, yaw: -1.6 }], heightAt: () => 3, count: 8 }; // prettier-ignore

test('people whose place comes later are the figures their crowd has already', async () => {
  // Keep the pause behind a door short: the usual pause can outlast the whole walk we watch.
  const passage = { ...PLACE, manners: { ...PLACE_PEOPLE, within: [0.5, 1] } },
    people = createLatePeople({ most: 12, middle: { x: 10, z: 0 }, reach: 12, told: Promise.resolve([passage, passage]) }),
    // (a crowd puts records of its own in the list)
    drawn = people.figures.map((figure, i) => (people.figures[i] = { ...figure, mine: true }));
  people.update(0.1, 12);
  assert.ok(drawn.every(({ out }) => out === 0));
  await people.ready;
  assert.equal(drawn.filter(({ out }) => out === 1).length, 12);
  // Small groups may be between trips at the final instant. Check the ground on every outing.
  let busiest = 0;
  for (let i = 0; i < 300; i++) {
    people.update(0.1, 12);
    const about = drawn.filter(({ out }) => out === 1);
    assert.ok(about.every(({ ground }) => ground === 3));
    busiest = Math.max(busiest, about.length);
  }
  assert.ok(people.figures.every((figure, i) => figure === drawn[i] && figure.mine));
  assert.ok(busiest > 3);
  assert.equal(people.told().length, 2);
});

test('they are dressed as told from the first, for a crowd dresses its figures before their place is read', async () => {
  const looks = ['nurse', 'doctor'],
    people = createLatePeople({ most: 9, middle: { x: 10, z: 0 }, reach: 12, looks, told: Promise.resolve([PLACE]) }),
    worn = people.figures.map(({ look }) => look);
  assert.deepEqual([...new Set(worn)].sort(), ['doctor', 'nurse']);
  await people.ready;
  people.update(0.1, 12);
  assert.deepEqual(people.figures.map(({ look }) => look), worn); // prettier-ignore
});

test('whom a crowd has dressed keeps the number of their look, the first of the table too, whatever their place would have them wear', async () => {
  const told = { ...PLACE, looks: ['headscarf', 'lecturer'], wears: ['hooded', ['jacketed', 'jacketed']] },
    people = createLatePeople({ most: 9, middle: { x: 10, z: 0 }, reach: 12, told: () => Promise.resolve([told]) });
  people.figures.forEach((figure, i) => (figure.look = i % 3)); // as crowd-batches.js leaves them
  await people.ready;
  people.update(0.1, 12);
  assert.deepEqual(people.figures.map(({ look }) => look), [0, 1, 2, 0, 1, 2, 0, 1, 2]); // prettier-ignore
});

test('of figures that a crowd has dressed already only those in kit run on a belt, and they are where the belts are', async () => {
  const belts = Array.from({ length: 6 }, (_, i) => ({
      spots: [{ x: 3 + i * 2, z: 2, y: 3, yaw: 0 }],
      rest: 'run',
      dressedFor: 'sport',
      minutes: [8, 9],
    })),
    manners = { ...PLACE_PEOPLE, together: [1, 0, 0], settlers: 1, dressed: { for: 'sport', share: 0.8 } },
    people = createLatePeople({
      ...{ most: 16, middle: { x: 10, z: 0 }, reach: 12, dressed: { sport: 6 } },
      told: Promise.resolve([PLACE, { ...PLACE, stays: belts, manners }]),
    }),
    kits = people.figures.map(({ dressedFor }) => dressedFor);
  assert.equal(kits.filter(kit => kit === 'sport').length, 6);
  await people.ready;
  let ran = 0;
  for (let i = 0; i < 1200; i++) {
    people.update(0.1, 12);
    const running = people.figures.filter(({ out, az, speed }) => out === 1 && Math.abs(az - 2) < 0.2 && speed > 1.9);
    assert.deepEqual(
      people.figures.filter(person => person.onBelt),
      running,
    );
    ran = Math.max(ran, running.length);
    assert.ok(running.every(({ dressedFor }) => dressedFor === 'sport'));
  }
  assert.ok(ran > 2, `${ran} ran at once`);
  assert.deepEqual(
    people.figures.map(({ dressedFor }) => dressedFor),
    kits,
    'and nobody is dressed anew',
  );
});

test('a runner is marked on the belt only until the first step off it', () => {
  const belt = { spots: [{ x: 5, z: 0, yaw: 0 }], rest: 'run', minutes: [0.1, 0.1] },
    people = createPlacePeople({ ...PLACE, doors: [PLACE.doors[0]], stays: [belt], roundTrips: true }),
    [runner] = people.figures;
  people.update(0.1);
  assert.ok(runner.onBelt);
  const first = runner.travel;
  for (let i = 0; i < 30; i++) people.update(0.1);
  assert.equal(runner.ax, 5);
  assert.ok(runner.travel - first >= 5.9);
  for (let i = 0; i < 100 && runner.ax === 5; i++) people.update(0.1);
  assert.ok(runner.ax < 5);
  assert.equal(runner.onBelt, false);
});

test('upper floors get their share of the house and each station gets its own uniform', async () => {
  const floor = y => ({
    ...PLACE,
    heightAt: () => y,
    day: { stay: 1 },
    manners: { ...PLACE_PEOPLE, together: [0, 1, 0], settlers: 1, dressed: { for: 'laboratory', count: 2, share: 1 } },
    stays: Array.from({ length: 4 }, (_, i) => ({
      spots: [{ x: 4 + 3 * i, z: 2, y, yaw: 0 }],
      dressedFor: 'laboratory',
      minutes: [10, 20],
    })),
  });
  const people = createLatePeople({
    most: 8,
    middle: { x: 10, z: 0 },
    reach: 20,
    dressed: { laboratory: 4 },
    told: Promise.resolve([floor(0), floor(4)]),
  });
  await people.ready;
  assert.deepEqual(
    people.told().map(({ out, staying }) => [out, staying]),
    [
      [4, 2],
      [4, 2],
    ],
  );
  assert.equal(people.figures.filter(f => f.role === 'sit' && !f.dressedFor).length, 0);
});

test('indoor rows can be seen at either door of a turned house, clear of the wall and roof', () => {
  const plan = {
      name: 'Shop',
      at: [20, 40],
      y: 3,
      turn: Math.PI / 2,
      peopleAtDoors: 4,
      outline: [
        [0, 0],
        [0, 10],
        [12, 10],
        [12, 0],
      ],
      storeys: [
        {
          height: 4,
          rooms: {
            name: 'shop',
            doors: [
              { at: [6, 10], wide: 2 },
              { at: [6, 0], wide: 2 },
            ],
          },
        },
      ],
    },
    house = { name: 'Shop', plan, rows: [], most: 1, middle: [6, 5], reach: 8 },
    [shop, usual] = createHousePeople([house, { ...house, plan: { ...plan, peopleAtDoors: undefined } }]),
    eye = { x: 25, y: 4.6, z: 34 };
  assert.equal(usual.visibleFrom, undefined);
  assert.ok(!shop.visibleFrom(eye, plan, () => false));
  assert.ok(shop.visibleFrom(eye, { ...plan }));
  assert.ok(shop.visibleFrom({ ...eye, x: 33 }, null));
  assert.ok(shop.visibleFrom({ ...eye, x: 17 }, null));
  assert.ok(!shop.visibleFrom({ ...eye, x: 31, z: 31 }, null));
  assert.ok(!shop.visibleFrom({ ...eye, x: 31, y: 8 }, null));
  assert.ok(!shop.visibleFrom({ ...eye, x: 31, y: 2 }, null));
  assert.ok(!shop.visibleFrom({ ...eye, x: 35 }, null));
});
