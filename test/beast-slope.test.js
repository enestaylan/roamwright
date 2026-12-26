import assert from 'node:assert/strict';
import test from 'node:test';
import { placeAt } from '../geometry/builder/placement.js';
import { slopeUnder } from '../motion/animals/beast-slope.js';

test('a beast on a slope lies along it whichever way it faces, both its fore and its hind feet on the ground', () => {
  const ground = (x, z) => 0.4 * x - 0.2 * z;
  for (const dir of [0, 0.7, 1.571, 3, -2.2]) {
    const at = { x: 12, z: -7 },
      place = { ...at, y: ground(at.x, at.z), s: 1.3, ry: dir, rx: slopeUnder({ s: 1.3, dir }, at, { ground }, 4), rz: 0 },
      matrix = new Float32Array(16);
    placeAt(matrix, 0, place);
    for (const foot of [0.6, -0.6]) {
      const [x, y, z] = [0, 1, 2].map(axis => matrix[8 + axis] * foot + matrix[12 + axis]);
      assert.ok(Math.abs(y - ground(x, z)) < 0.01, `${foot} at ${dir}: ${y - ground(x, z)} m off the ground`);
    }
  }
});

test('one that stands reads the ground once, and one that walks onto a slope comes to it without a jolt', () => {
  let read = 0;
  const ground = x => (read++, x > 5 ? (x - 5) * 0.5 : 0),
    beast = { s: 1, dir: Math.PI / 2 },
    at = { x: 0, z: 0 };
  for (let i = 0; i < 100; i++) assert.equal(Math.abs(slopeUnder(beast, at, { ground }, i / 60)), 0);
  assert.equal(read, 2);
  let was = 0,
    now = 0;
  for (let i = 100; i < 700; i++) {
    at.x += 1.2 / 60;
    now = slopeUnder(beast, at, { ground }, i / 60);
    assert.ok(Math.abs(now - was) < 0.03, `${now - was} in a frame`);
    was = now;
  }
  assert.ok(Math.abs(now + Math.atan(0.5)) < 0.01 && read < 75, `${now}, ${read} readings`);
  assert.equal(
    0 + slopeUnder(beast, { x: 400, z: 0 }, { ground: () => 2 }, 90),
    0,
    'out of sight for long, it lies as the ground does at once',
  );
  assert.ok(slopeUnder({ s: 1, dir: 0 }, at, { ground: (x, z) => 9 * z }, 0) >= -0.75, 'never steeper than a beast can stand');
});
