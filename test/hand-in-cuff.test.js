import assert from 'node:assert/strict';
import test from 'node:test';
import { crowdHead } from '../geometry/people/crowd-head.js';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { BONES, FORE_L, FORE_R, HAND_L, HAND_R, SHOULDERS } from '../geometry/bodies/figure-bones.js';
import { personToday } from './posed-people.js';

const buildBody = todaysBodies(),
  SLEEVE = 0.03, // how far off an arm its outermost sleeve is looked for (metres)
  SKIN = 1.5, // the palette's slots from which a point of a crowd's body is its own skin or hair
  less = (a, b) => a.map((v, k) => v - b[k]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// How far beyond a cloth's triangles `to` lies, seen from `from`: 0 where none of them is crossed on the way.
function beyond(from, to, triangles) {
  const way = less(to, from);
  let most = 0;
  for (const [a, b, c] of triangles) {
    const along = less(b, a),
      aside = less(c, a),
      h = cross(way, aside),
      det = dot(along, h);
    if (Math.abs(det) < 1e-14) continue;
    const off = less(from, a),
      u = dot(off, h) / det,
      q = cross(off, along),
      v = dot(way, q) / det,
      at = dot(aside, q) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && at > 0 && at < 1) most = Math.max(most, (1 - at) * Math.hypot(...way));
  }
  return most;
}

test("a near hand's skin stays inside the cuff it comes out of, however the wrist is bent", () => {
  for (const name of [
    'student',
    'caller',
    'hooded',
    'boy',
    'suit',
    'texting',
    'veiled',
    'aunt',
    'office',
    'long coat',
    'out running',
    'rucksack',
    'parent',
  ]) {
    const person = personToday(buildBody, name),
      { near } = person,
      { position, skinIndex, skinWeight } = crowdHead(buildBody, person.variant.look, 7, {}).flesh,
      point = (list, i) => Array.from(list.subarray(i * 3, i * 3 + 3));
    for (const focus of [undefined, 'talk', 'drink']) {
      const posed = person.pose({ t: 3, focus });
      for (const [side, hand, fore] of [
        [1, HAND_R, FORE_R],
        [-1, HAND_L, FORE_L],
      ]) {
        const cuff = [];
        for (let t = 0; t < near.index.length; t += 3) {
          const corners = [...near.index.subarray(t, t + 3)];
          if (corners.every(i => near.aPalette[i] < SKIN && near.aJoints[i * 2] === fore)) cuff.push(corners.map(i => point(posed, i)));
        }
        const wrist = [];
        for (let i = 0; i < position.length / 3; i++) {
          const [x, y, z] = point(position, i);
          if (x * side > 0.1 && y < SHOULDERS - 0.55 && y > SHOULDERS - 0.67) wrist.push([i, -x, y, z]); // (a crowd is modelled mirrored)
        }
        const middle = wrist.reduce((sum, [, x]) => sum + x, 0) / wrist.length;
        assert.ok(cuff.length > 50 && wrist.length > 50, name);
        for (const [i, x, y, z] of wrist) {
          const placed = at => {
            const out = [0, 0, 0];
            for (let k = i * 4; k < i * 4 + 4; k++)
              if (skinWeight[k])
                person.placed(skinIndex[k] >= BONES ? hand : skinIndex[k], at).forEach((v, a) => (out[a] += (v * skinWeight[k]) / 255));
            return out;
          };
          const [from, to] = [placed([middle, y, 0]), placed([x, y, z])],
            way = less(to, from),
            further = to.map((v, k) => v + (way[k] / Math.hypot(...way)) * SLEEVE);
          if (beyond(to, further, cuff)) continue; // another sleeve lies over the one it comes through
          const out = beyond(from, to, cuff);
          assert.ok(out < 0.0005, `${name}, ${focus ?? 'at rest'}: ${(out * 1000).toFixed(1)} mm out at ${(y - SHOULDERS).toFixed(3)}`);
        }
      }
    }
  }
});
