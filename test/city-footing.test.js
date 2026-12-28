import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHouse } from '../geometry/towns/city-building.js';
import { groundAt, groundOver, stripsUnder, windowsUnder } from '../geometry/towns/city-footing.js';
import { CITY_STYLES } from '../geometry/towns/city-styles.js';
import { LEVEL } from '../geometry/towns/city-window.js';

const PLOT = [
    [0, 0],
    [18, 0],
    [18, -15],
    [0, -15],
  ],
  SIDES = ['street', 'party', 'court', 'street'];
const specOf = style => {
  const { heights, ages, uses } = CITY_STYLES[style];
  return { footprint: PLOT, sides: SIDES, style, use: uses[0], age: ages[0] + 5, height: (heights[0] * 2 + heights[1]) / 3, seed: 5 };
};
const lowest = ({ position }) => {
  let low = Infinity;
  for (let i = 1; i < position.length; i += 3) low = Math.min(low, position[i]);
  return low;
};
// Whether anything stands behind a point of the front of PLOT, looking in, or a hand beside it: a window's sill leaves a finger's breadth.
const isShut = (parts, u, v) => [0, 0.05].some(aside => covers(parts, u + aside, v + aside));
function covers({ position }, u, v) {
  for (let face = 0; face < position.length / 12; face++) {
    const at = [0, 1, 3, 2].map(k => position.subarray((face * 4 + k) * 3, (face * 4 + k) * 3 + 3));
    if (at.some(p => p[2] < -0.6)) continue;
    let inside = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const [a, b] = [at[i], at[j]];
      if (a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

test('the ground along a wall is read between its heights', () => {
  const wall = { falls: [0, -1, -4], length: 20 };
  assert.equal(groundAt(wall, 5), -0.5);
  assert.equal(groundAt(wall, 20), -4);
  assert.deepEqual(groundOver(wall, [5, 15]), { low: -2.5, high: -0.5 });
  assert.equal(groundAt({ length: 20 }, 7), 0);
});

test('a front gains a row of windows for every storey its street falls', () => {
  const rows = ground => windowsUnder([0, 1], 0, ground).length;
  assert.deepEqual([-0.5, -1.5, -3, -5, -7.6].map(rows), [0, 1, 1, 2, 3]);
  assert.deepEqual(stripsUnder(-7, 0), [-7, -6, -3, 0]);
  for (const hole of windowsUnder([0, 1], 0, -5)) assert.ok(hole.v0 > -4.7 && Math.floor(hole.v0 / 3) === Math.floor(hole.v1 / 3));
});

test('every way of building goes down to a street that falls, and leaves no gap over it', () => {
  for (const style of Object.keys(CITY_STYLES))
    for (const drop of [-0.6, -2, -5]) {
      const falls = [
        [0, drop],
        [drop, drop],
        [drop, 1],
        [1, 0],
      ].map(([a, b], i) => (i === 3 ? [drop / 2, 0] : [a, b]));
      for (const level of [LEVEL.near, LEVEL.middle, LEVEL.far]) {
        const { walls, glass } = buildHouse({ ...specOf(style), falls }, { level });
        for (const { position } of [walls, glass]) assert.ok(position.every(Number.isFinite), `${style} has a corner nowhere`);
        assert.ok(
          Math.abs(lowest(walls) - (drop - 0.15)) < 0.2,
          `${style} at level ${level} ends at ${lowest(walls)}, the ground at ${drop}`,
        );
        const joined = { position: Float32Array.from([...walls.position, ...glass.position]) };
        for (let u = 0.37; u < 18; u += 0.9)
          for (let v = groundAt({ falls: falls[0], length: 18 }, u) + 0.21; v < 4; v += 0.47)
            assert.ok(isShut(joined, u, v), `${style} at level ${level}, street at ${drop}: a gap at ${u.toFixed(2)}, ${v.toFixed(2)}`);
      }
    }
});

test('a hollow outline gets a roof over all of it and over nothing else', () => {
  const hollow = [
      [0, 0],
      [16, 0],
      [16, -8],
      [7, -8],
      [7, -16],
      [0, -16],
    ],
    { walls } = buildHouse({ footprint: hollow, height: 12, style: 'walkup', use: 'home', seed: 3 }, { level: LEVEL.far });
  const areas = new Map();
  for (let face = 0; face < walls.faces; face++) {
    const p = k => walls.position.subarray((face * 4 + k) * 3, (face * 4 + k) * 3 + 3),
      corners = [p(0), p(1), p(3), p(2)];
    if (walls.normal[face * 16 + 1] < 120) continue;
    const height = corners[0][1].toFixed(2),
      area = Math.abs(corners.reduce((sum, a, i) => sum + a[0] * corners[(i + 1) % 4][2] - corners[(i + 1) % 4][0] * a[2], 0)) / 2;
    areas.set(height, (areas.get(height) ?? 0) + area);
  }
  const area = Math.max(...areas.values());
  assert.ok(Math.abs(area - (16 * 8 + 7 * 8)) < 0.5, `${area} square metres of roof`);
});
