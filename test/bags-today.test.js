// A bag at the hip: the arm that hangs there keeps out of it, standing and walking.
import assert from 'node:assert/strict';
import test from 'node:test';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { FORE_L, FORE_R, HAND_L, HAND_R, ROOT } from '../geometry/bodies/figure-bones.js';
import { personToday } from './posed-people.js';

const buildBody = todaysBodies(),
  TOUCH = 0.003; // metres

// The triangles of the bag itself: of the pieces that hang from the trunk wholly to one side of it, the one that is broadest from front to back.
function bagOf({ position, index, aJoints }) {
  const same = new Map(), // points that lie on one another are one
    of = Array.from(aJoints.filter((_, i) => i % 2 === 0)).keys(),
    up = [...of].map(i => {
      const key = [0, 1, 2].map(k => Math.round(position[i * 3 + k] * 2e4)).join();
      return same.get(key) ?? (same.set(key, i), i);
    }),
    root = i => {
      while (up[i] !== i) i = up[i];
      return i;
    };
  for (let i = 0; i < index.length; i += 3) for (const next of [index[i + 1], index[i + 2]]) up[root(next)] = root(index[i]);
  const pieces = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const r = root(index[i]);
    if (!pieces.has(r)) pieces.set(r, []);
    pieces.get(r).push([index[i], index[i + 1], index[i + 2]]);
  }
  let bag,
    broadest = 0;
  for (const piece of pieces.values()) {
    const along = k => piece.flat().map(i => position[i * 3 + k]),
      [x, y, z] = [0, 1, 2].map(k => [Math.min(...along(k)), Math.max(...along(k))]);
    if (aJoints[piece[0][0] * 2] !== ROOT || Math.min(Math.abs(x[0]), Math.abs(x[1])) < 0.05 || x[0] * x[1] < 0 || y[0] < 0.5 || y[1] > 1.1)
      continue;
    if (z[1] - z[0] > broadest) [bag, broadest] = [piece, z[1] - z[0]];
  }
  return bag;
}

// The planes of a body that bulges everywhere: [normal, how far off], out of it.
function planesOf(triangles, at) {
  const points = [...new Set(triangles.flat())].map(at),
    middle = [0, 1, 2].map(k => points.reduce((sum, p) => sum + p[k], 0) / points.length);
  return triangles.flatMap(corners => {
    const [a, b, c] = corners.map(at),
      [u, v] = [b, c].map(p => p.map((q, k) => q - a[k])),
      way = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      long = Math.hypot(...way);
    if (long < 1e-9) return [];
    const off = way.reduce((sum, w, k) => sum + w * a[k], 0),
      turn = way.reduce((sum, w, k) => sum + w * middle[k], 0) > off ? -1 / long : 1 / long;
    return [[...way.map(w => w * turn), off * turn]];
  });
}

test('the arm beside a bag keeps out of it, standing and walking', () => {
  for (const { name, wears } of TODAY_LOOKS) {
    if (!wears.some(({ cut }) => cut === 'shoulder bag' || cut === 'cross bag')) continue;
    const { near, pose } = personToday(buildBody, name),
      bag = bagOf(near),
      arms = [...near.aWeight.keys()].filter(i => near.aWeight[i] > 128 && [FORE_L, FORE_R, HAND_L, HAND_R].includes(near.aJoints[i * 2]));
    assert.ok(bag, `${name} has a bag at the hip`);
    for (const speed of [0, 1.3])
      for (let k = 0; k < 5; k++) {
        const out = pose({ ph: (k * 2.399) % 6.28, t: k * 3.7 + 1, speed, phase: k * 1.257 }),
          planes = planesOf(bag, i => [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]]);
        for (const i of arms) {
          const [x, y, z] = [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]];
          assert.ok(
            planes.some(([a, b, c, off]) => off - a * x - b * y - c * z < TOUCH),
            `${name} at ${speed} m/s, ${k}: an arm is in the bag`,
          );
        }
      }
  }
});
