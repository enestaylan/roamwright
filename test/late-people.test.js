import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLatePeople } from '../motion/towns/late-people.js';
import { PLACE_PEOPLE } from '../motion/towns/place-people.js';

const PLACE = { ways: [{ line: [[0, 0], [20, 0]] }], doors: [{ x: 0, z: 0, yaw: 1.6 }, { x: 20, z: 0, yaw: -1.6 }], heightAt: () => 3, count: 8 }; // prettier-ignore

test('people whose place comes later are the figures their crowd has already', async () => {
  const people = createLatePeople({ most: 12, middle: { x: 10, z: 0 }, reach: 12, told: Promise.resolve([PLACE, PLACE]) }),
    // (a crowd puts records of its own in the list)
    drawn = people.figures.map((figure, i) => (people.figures[i] = { ...figure, mine: true }));
  people.update(0.1, 12);
  assert.ok(drawn.every(({ out }) => out === 0));
  await people.ready;
  // (who stands out at one instant is where a wave of them is: all are set out along the way, go in at its far door within fifteen seconds and come
  // out again as their time within passes. The most who stand out at once over half a minute says that the crowd's figures are shown, and on what)
  let most = [];
  for (let i = 0; i < 300; i++) {
    people.update(0.1, 12);
    const out = drawn.filter(({ out }) => out === 1);
    if (out.length > most.length) most = out;
  }
  assert.ok(people.figures.every((figure, i) => figure === drawn[i] && figure.mine));
  assert.ok(most.length > 3 && most.every(({ ground }) => ground === 3));
  assert.equal(people.told().length, 2);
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
