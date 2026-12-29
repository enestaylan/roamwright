import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STREET_BEAST_KINDS, createStreetBeasts, restingBeast } from '../motion/herds/crowd-beasts.js';

const { cat, dog } = STREET_BEAST_KINDS;

test('a beast with one place stays there as high as it is told, and one with more goes round them', () => {
  const asleep = restingBeast(cat, { places: [{ x: 3, z: 4, y: 1.1, yaw: 2, rest: 'lie' }], coat: 0xe0a060 }, () => 0.5);
  assert.deepEqual([asleep.ax, asleep.az, asleep.ground, asleep.yaw, asleep.coat, asleep.sp], [3, 4, 1.1, 2, 0xe0a060, 0]);
  const round = restingBeast(dog, { places: [{ x: 0, z: 0, seconds: 30 }, { x: 6, z: 0, seconds: 50 }] }, () => 0.5); // prettier-ignore
  assert.ok(round.T > 80);
  assert.throws(() => restingBeast(cat, { places: [{ x: 0, z: 0, rest: 'fly' }] }, () => 0.5), /can sit, lie/);
});

test('those of one kind are one crowd', () => {
  const crowds = [],
    { beastsAtRest } = createStreetBeasts({ addCrowd: (list, told) => crowds.push([list.length, told.range]), herdLook: () => ({}) });
  beastsAtRest([{ kind: 'cat', places: [{ x: 0, z: 0 }] }, { kind: 'dog', places: [{ x: 1, z: 0 }] }, { kind: 'cat', places: [{ x: 2, z: 0 }] }], () => 0.5, 0, 0, 40); // prettier-ignore
  assert.deepEqual(crowds, [[2, 40], [1, 40]]); // prettier-ignore
});
