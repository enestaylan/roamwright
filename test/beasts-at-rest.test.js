import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canineBodies } from '../geometry/animals/canine-body.js';
import { canineHerd } from '../rendering/animals/animal-canine-cast.js';
import { herdWork } from '../rendering/animals/animal-herd-cast.js';
import { tablePoint } from '../motion/bodies/pose-table.js';
import { STREET_BEAST_KINDS, createStreetBeasts, restingBeast } from '../motion/herds/crowd-beasts.js';

const { cat, dog } = STREET_BEAST_KINDS;

test('a beast with one place stays there as high as it is told, and one with more goes round them', () => {
  const asleep = restingBeast(cat, { places: [{ x: 3, z: 4, y: 1.1, yaw: 2, rest: 'lie' }], coat: 0xe0a060 }, () => 0.5);
  assert.deepEqual([asleep.ax, asleep.az, asleep.ground, asleep.yaw, asleep.coat, asleep.sp], [3, 4, 1.1, 2, 0xe0a060, 0]);
  const round = restingBeast(dog, { places: [{ x: 0, z: 0, seconds: 30 }, { x: 6, z: 0, seconds: 50 }] }, () => 0.5); // prettier-ignore
  assert.ok(round.T > 80);
  assert.equal(round.ground, undefined);
  const terrace = [{ x: 0, z: 0, y: 2 }, { x: 6, z: 0, y: 2 }]; // prettier-ignore
  assert.equal(restingBeast(cat, { places: terrace }, () => 0.5).ground, 2);
  assert.throws(() => restingBeast(cat, { places: [terrace[0], { x: 6, z: 0 }] }, () => 0.5), /at one height/);
  assert.throws(() => restingBeast(cat, { places: [{ x: 0, z: 0, rest: 'fly' }] }, () => 0.5), /can sit, lie/);
});

test('those of one kind are one crowd', () => {
  const crowds = [],
    { beastsAtRest } = createStreetBeasts({ addCrowd: (list, told) => crowds.push([list.length, told.range]), herdLook: () => ({}) });
  beastsAtRest([{ kind: 'cat', places: [{ x: 0, z: 0 }] }, { kind: 'dog', places: [{ x: 1, z: 0 }] }, { kind: 'cat', places: [{ x: 2, z: 0 }] }], () => 0.5, 0, 0, 40); // prettier-ignore
  assert.deepEqual(crowds, [[2, 40], [1, 40]]); // prettier-ignore
});

const done = work => {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
};
// The last pose of a street beast's rest: how low and how high it is, its middle's height at either end, and how long and how broad it lies.
function resting(kind, rest, own = {}) {
  const { look, size, speed } = STREET_BEAST_KINDS[kind],
    herd = done(canineHerd({ look: { ...look, c1: 0x9a8a78, ...own }, size: size[0], speed, moments: 2, rests: [rest] })),
    { position } = done(herd.frames(() => herd.skin(1))).rests[0].at(-1).attributes,
    points = Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)]),
    least = axis => Math.min(...points.map(p => p[axis])),
    most = axis => Math.max(...points.map(p => p[axis]));
  return {
    low: least(1),
    high: most(1),
    wide: most(0) - least(0),
    long: most(2) - least(2),
    nose: Math.max(...points.filter(p => p[2] > most(2) - 0.12).map(p => p[1])),
  };
}

test('a dog lies upright with its head up, on its side with all of it on the ground, or curled up; a cat on its belly', () => {
  const [up, side, curl, cat] = [resting('dog', 'lie'), resting('dog', 'side'), resting('dog', 'curl'), resting('cat', 'lie')];
  for (const [name, { low }] of Object.entries({ up, side, curl, cat }))
    assert.ok(Math.abs(low) < 0.08, `${name}: its lowest point is at ${low.toFixed(3)}`);
  assert.ok(
    up.nose > 0.6 * up.high && up.high > 0.8 && up.high < 1.2,
    `upright its nose is at ${up.nose.toFixed(2)} of ${up.high.toFixed(2)}`,
  );
  assert.ok(
    side.high < 0.5 * up.high && side.wide > 1.5 * up.wide,
    `on its side it is ${side.high.toFixed(2)} high, its legs out to ${side.wide.toFixed(2)}`,
  );
  assert.ok(curl.long < 0.6 * up.long && curl.high < 0.75, `curled up it is ${curl.long.toFixed(2)} long and ${curl.high.toFixed(2)} high`);
  assert.throws(() => resting('cat', 'curl'), /can sit, lie/);
});

test('a beast that lies awake turns its head and ears to a sound, near the eye alone, and one asleep does not', () => {
  const { look, size, speed } = STREET_BEAST_KINDS.dog,
    { levels } = done(
      herdWork({
        ...{ look: { ...look, c1: 0x9a8a78 }, size: size[0], speed, moments: 2, rests: ['lie', 'curl'] },
        levels: [2, 1].map(skin => ({ skin, cell: 0, from: 0 })),
      }),
    ),
    [{ rows, table }, far] = levels,
    lastOf = ([first, count]) => first + count - 1,
    [open, twin] = [[], []];
  assert.ok(!far.rows.hears);
  assert.equal(rows.hears[lastOf(rows.rests[1])] ?? -1, -1);
  let moved = 0;
  for (let i = 0; i < table.vertices; i++) {
    tablePoint(table, lastOf(rows.rests[0]), i, open);
    tablePoint(table, rows.hears[lastOf(rows.rests[0])], i, twin);
    if (Math.hypot(...open.map((v, k) => v - twin[k])) > 0.02) moved++;
  }
  assert.ok(moved > 200 && moved < 0.6 * table.vertices, `${moved} of ${table.vertices} points move`);
});

test('a dog a town has seen to has a plate in one ear', () => {
  const corners = earTag =>
      canineBodies({ kind: 'hound', breed: 'streetDog', c1: 0x9a8a78, earTag }).map(({ position }) => position.length / 3),
    [plain, tagged] = [corners(null), corners(0xffd000)];
  assert.deepEqual(tagged.map((n, i) => n - plain[i]), [0, 60]); // prettier-ignore
});
