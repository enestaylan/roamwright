import assert from 'node:assert/strict';
import test from 'node:test';
import { farCrowdArrays, farHairline } from '../geometry/people/crowd-far.js';
import { HEAD_PRESETS } from '../geometry/people/head-presets.js';

const [SKIN, HAIR] = [2, 3], // the palette's rows of a far body (crowd-weld.js)
  THROAT = 1.55, // metres: above it a body is all head
  MIDDLE = [0, 1.667, -0.005],
  CROWN = 0.12, // so far over the hairline the hair stands off the skull: at the line itself it goes down to the skin
  STANDS = [0.006, 0.022]; // how far it stands off there at the least and at the most

// The triangles of the head of one palette's row, by their corners about the head's middle.
function sidesOf({ position, aPalette, index }, palette) {
  const corner = i => [0, 1, 2].map(k => position[i * 3 + k] - MIDDLE[k]),
    sides = [];
  for (let i = 0; i < index.length; i += 3) {
    const at = [...index.slice(i, i + 3)];
    if (at.every(v => Math.round(aPalette[v]) === palette && position[v * 3 + 1] > THROAT)) sides.push(at.map(corner));
  }
  return sides;
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  minus = (a, b) => a.map((v, k) => v - b[k]);

// How far out from the head's middle a surface lies on the way to a point, in lengths of that way; 0 where it is open.
const outTo = (sides, way) =>
  Math.max(
    0,
    ...sides.map(([a, b, c]) => {
      const [u, v] = [minus(b, a), minus(c, a)],
        p = cross(way, v),
        det = dot(u, p);
      if (Math.abs(det) < 1e-12) return 0;
      const s = dot(a, p) / -det,
        q = cross(a.map(n => -n), u), // prettier-ignore
        t = dot(way, q) / det;
      return s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6 ? 0 : dot(v, q) / det;
    }),
  );

test('at every far level the hair stands off the whole crown, and no skull comes through it', () => {
  for (const level of ['distant', 'remote', 'press', 'mass'])
    for (const [name, head] of Object.entries(HEAD_PRESETS)) {
      const made = farCrowdArrays(level, { head }),
        [skull, cap] = [SKIN, HAIR].map(palette => sidesOf(made, palette));
      assert.ok(cap.length, `${level}: no hair`);
      // (its corners, the middles of its edges and its own middle)
      for (const side of skull)
        for (const weights of [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
          [0.5, 0.5, 0],
          [0, 0.5, 0.5],
          [0.5, 0, 0.5],
          [1 / 3, 1 / 3, 1 / 3],
        ]) {
          const p = [0, 1, 2].map(k => dot(weights, side.map(corner => corner[k]))); // prettier-ignore
          if (farHairline(...p.map(v => v / Math.hypot(...p))) < CROWN) continue;
          const off = (outTo(cap, p) - 1) * Math.hypot(...p),
            told = `${level}, ${name}: the hair stands ${(off * 1000).toFixed(1)} mm off the skull at ${p.map(v => v.toFixed(3))}`;
          assert.ok(off > STANDS[0], told);
          assert.ok(off < STANDS[1], told);
        }
    }
});

test('a face is of the skin its wearer is given at every far level: no other hue, and hardly darker', () => {
  const LEAST = 0.9, // of the skin given, over the whole of the face
    HUE = 0.05; // how far apart its red, green and blue may be
  for (const level of ['distant', 'remote', 'press', 'mass'])
    for (const [name, head] of Object.entries({ man: HEAD_PRESETS.man, woman: HEAD_PRESETS.woman })) {
      const { position, color, aPalette } = farCrowdArrays(level, { head }),
        steps = color.length / (position.length / 3),
        sum = [0, 0, 0];
      let count = 0;
      for (let i = 0; i < position.length / 3; i++) {
        if (Math.round(aPalette[i]) !== SKIN || position[i * 3 + 1] < THROAT || position[i * 3 + 2] < 0.03) continue;
        for (let k = 0; k < 3; k++) sum[k] += color[i * steps + k] / 255;
        count++;
      }
      const seen = sum.map(v => v / count),
        told = `${level}, ${name}: ${seen.map(v => v.toFixed(2))} of the skin given`;
      assert.ok(count, `${level}: a face`);
      assert.ok(Math.min(...seen) > LEAST, told);
      assert.ok(Math.max(...seen) - Math.min(...seen) < HUE, told);
    }
});
