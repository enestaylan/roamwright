import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createDoorSwing } from '../index.js';

const { traceWalks, walkThroughDoors } = createRequire(import.meta.url)('../tools/door-walks.cjs');
const world = { anchorOf: (scene, key) => (key === 'yard' ? { x: 20, y: 0, z: 0 } : { x: 10, y: 0, z: 0 }), ground: () => 0 };
const door = () => createDoorSwing({ x: 9.5, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 1, height: 2, rest: 0 });

test('a scene’s walks are followed from place to place, broken off, shown and hidden, and set anew at another anchor', () => {
  const walks = traceWalks(
    {
      cast: { one: { p: [0, 3] }, two: { p: [1, 1], hide: true } },
      steps: [
        [1, 'move', 'one', 0, -3, 6],
        [4, 'move', 'one', 2, 0, 2],
        [2, 'move', 'two', 1, -1, 2],
        [3, 'show', 'two'],
        [8, 'anchor', 'yard'],
        [9, 'place', 'one', 1, 1],
      ],
    },
    world,
  );
  const one = walks.filter(w => w.who === 'one'),
    two = walks.filter(w => w.who === 'two');
  assert.deepEqual(
    one.map(w => [w.from, w.x1, w.z1, w.on]),
    [
      [0, 10, 3, false],
      [1, 10, 0, true],
      [4, 12, 0, false],
      [9, 21, 1, false],
    ],
  );
  assert.equal(two.at(-1).seenFrom, 3);
});

test('who walks through a shut leaf is found, and nobody does once it swings', () => {
  const walks = traceWalks({ cast: { one: { p: [0, 3] }, still: { p: [0.1, 2] } }, steps: [[1, 'move', 'one', 0, -3, 5]] }, world),
    shut = walkThroughDoors(walks, [door()], { still: true }),
    swung = walkThroughDoors(walks, [door()]);
  assert.deepEqual(
    shut.through.map(h => h.who),
    ['one'],
  );
  assert.deepEqual(swung.through, []);
  assert.equal(swung.opened, 1);
  assert.ok(swung.nearest > 0.2 && swung.fastest < 3, `${swung.nearest} ${swung.fastest}`);
});

test('one hidden before the door, or put on its other side, has not walked through it', () => {
  const steps = [
    [1, 'move', 'one', 0, -3, 5],
    [2, 'hide', 'one'],
  ];
  assert.equal(walkThroughDoors(traceWalks({ cast: { one: { p: [0, 3] } }, steps }, world), [door()], { still: true }).through.length, 0);
  const put = [[1, 'place', 'one', 0, -3]];
  assert.equal(
    walkThroughDoors(traceWalks({ cast: { one: { p: [0, 3] } }, steps: put }, world), [door()], { still: true }).through.length,
    0,
  );
});
