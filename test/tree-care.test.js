// The braces and both ends of every lateral must enter the soil on a bank.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { stakeTree, dripLines } from '../geometry/towns/tree-care.js';

const ground = (x, z) => 0.16 * x - 0.07 * z;
test('the feet of the stakes enter a slope and their heads meet in one binding', () => {
  const faces = new CityFaces(),
    { y0, y1, points } = stakeTree(faces, ground, { x: 2, z: 3, turn: 0.5, high: 1.2, spread: 0.4 }),
    top = ground(2, 3) + 1.2,
    feet = new Set();
  assert.ok(y1 > top && points.every(([x, z]) => Math.hypot(x - 2, z - 3) > 0.4));
  for (let i = 0; i < faces.faces * 4; i++) {
    const [x, y, z] = faces.position.subarray(i * 3, i * 3 + 3);
    assert.ok(y >= y0 - 0.02 && y <= y1);
    if (Math.hypot(x - 2, z - 3) > 0.3) {
      assert.ok(y < ground(x, z));
      feet.add(Math.round(Math.atan2(z - 3, x - 2) * 2));
    } else assert.ok(Math.abs(y - top) < 0.05);
  }
  assert.equal(feet.size, 3);
  assert.equal(faces.surface, SURFACE.cloth);
});
test('drip hoses follow a narrowing bed and return underground at both ends', () => {
  const faces = new CityFaces(),
    bed = {
      from: [
        [0, 0],
        [4, 0],
      ],
      to: [
        [1, 3],
        [3, 3],
      ],
      apart: 0.6,
    },
    ends = new Set(),
    tops = new Set();
  dripLines(faces, ground, bed);
  for (let i = 0; i < faces.faces * 4; i++) {
    const [x, y, z] = faces.position.subarray(3 * i, 3 * i + 3),
      h = y - ground(x, z),
      row = Math.round(z / bed.apart);
    assert.ok(h >= -0.04 && h <= 0.023);
    assert.ok(x >= z / 3 - 0.03 && x <= 4 - z / 3 + 0.03);
    if (h < -0.01) ends.add(2 * row + Number(x > 2));
    if (h > 0.01) tops.add(row);
  }
  assert.equal(ends.size, 12);
  assert.equal(tops.size, 6);
  assert.throws(() => dripLines(faces, ground, { ...bed, apart: 0 }), RangeError);
});

test('a hose pressed halfway into coarse soil puts its centre on the ground', () => {
  const faces = new CityFaces();
  dripLines(faces, () => 0, {
    from: [
      [0, 0],
      [1, 0],
    ],
    to: [
      [0, 1],
      [1, 1],
    ],
    buried: 1,
    radius: 0.015,
  });
  const corners = faces.position.slice(0, faces.faces * 12);
  assert.ok(Math.abs(Math.max(...corners.filter((_, i) => i % 3 === 1)) - 0.015) < 0.001);
});
