import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLatePeople } from '../motion/towns/late-people.js';

const PLACE = { ways: [{ line: [[0, 0], [20, 0]] }], doors: [{ x: 0, z: 0, yaw: 1.6 }, { x: 20, z: 0, yaw: -1.6 }], heightAt: () => 3, count: 8 }; // prettier-ignore

test('people whose place comes later are the figures their crowd has already', async () => {
  const people = createLatePeople({ most: 12, middle: { x: 10, z: 0 }, reach: 12, told: Promise.resolve([PLACE, PLACE]) }),
    // (a crowd puts records of its own in the list)
    drawn = people.figures.map((figure, i) => (people.figures[i] = { ...figure, mine: true }));
  people.update(0.1, 12);
  assert.ok(drawn.every(({ out }) => out === 0));
  await people.ready;
  for (let i = 0; i < 300; i++) people.update(0.1, 12);
  assert.ok(people.figures.every((figure, i) => figure === drawn[i] && figure.mine));
  const about = drawn.filter(({ out }) => out === 1);
  assert.ok(about.length > 3 && about.every(({ ground }) => ground === 3));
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
