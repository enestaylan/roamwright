import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canineHerd } from '../rendering/animals/animal-canine-cast.js';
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

test('a dog lies on its elbows and its belly with its head down on its paws, and the tail of a cat that lies goes into no ground', () => {
  const lying = ([kind, h]) => {
    const { look, size, speed } = STREET_BEAST_KINDS[kind],
      done = work => {
        for (;;) {
          const step = work.next();
          if (step.done) return step.value;
        }
      },
      herd = done(canineHerd({ look: { ...look, c1: 0x9a8a78, h }, size: size[0], speed, moments: 2, rests: ['lie'] })),
      { position } = done(herd.frames(() => herd.skin(1))).rests[0].at(-1).attributes,
      points = Array.from({ length: position.count }, (_, i) => [position.getY(i), position.getZ(i)]),
      ahead = Math.max(...points.map(([, z]) => z));
    return {
      low: Math.min(...points.map(([y]) => y)),
      high: Math.max(...points.map(([y]) => y)),
      nose: Math.max(...points.filter(([, z]) => z > ahead - 0.12).map(([y]) => y)),
    };
  };
  const dog = lying(['dog', 1]),
    cat = lying(['cat', 1]);
  assert.ok(Math.abs(dog.low) < 0.04, `the dog's lowest point is at ${dog.low.toFixed(3)}`);
  assert.ok(dog.high < 0.85, `it lies ${dog.high.toFixed(2)} high`);
  assert.ok(dog.nose < 0.6 * dog.high, `its nose is at ${dog.nose.toFixed(2)}`);
  assert.ok(cat.low > -0.06, `the cat's tail is at ${cat.low.toFixed(3)}`);
});
