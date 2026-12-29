import assert from 'node:assert/strict';
import { test } from 'node:test';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { overBrow } from '../geometry/people/far-hair.js';
import { HAIR_TODAY } from '../geometry/people/hair-today.js';
import { HAIR_FAR, HAIR_THIN } from '../geometry/people/hair-tags.js';
import { ownColours } from '../rendering/people/crowd-own-shader.js';

const buildBody = todaysBodies(),
  LEVELS = [3, 1],
  // the points of hair on a head, metres
  hairOf = (hairStyle, lod) => {
    const { parts } = buildBody(
        { person: {}, fem: true, garb: 'tunic', wears: [], c1: 0x445566, hairStyle, skin: 0xc99a7b, hair: 0x5a3c22 },
        5,
        lod,
      ),
      out = [];
    for (let i = 0; i < parts.aTag.length; i++)
      if (parts.aTag[i] > HAIR_FAR - 0.01 && parts.aTag[i] < HAIR_THIN - 0.05)
        out.push([parts.position[i * 3], parts.position[i * 3 + 1], parts.position[i * 3 + 2]]);
    return out;
  },
  least = (points, axis) => Math.min(...points.map(p => p[axis]));

test('a fringe covers the brow down to its line and leaves the eyes', () => {
  const { fringe, lob } = HAIR_TODAY;
  assert.ok(overBrow(fringe, 0, 45, 95) > 0.9);
  assert.equal(overBrow(fringe, 0, 20, 95), 0);
  assert.equal(overBrow(fringe, 0, 45, -60), 0, 'nor behind');
  assert.equal(overBrow(lob, 0, 45, 95), 0, 'a cut without one');
});

test('hair cut to one line ends at it from farther off as well', () => {
  for (const lod of LEVELS) {
    const hair = hairOf('lob', lod),
      foot = least(hair, 1),
      low = hair.filter(([, y]) => y < foot + 0.012);
    assert.ok(low.length > 8, `${low.length} points along its foot`);
    assert.ok(Math.max(...low.map(p => p[2])) - Math.min(...low.map(p => p[2])) > 0.12, 'from before the ear to behind');
  }
});

test('hair tied half up falls behind the ears from farther off as well', () => {
  // how far forward the hair beside the neck comes, a hand's breadth under the crown of the ears
  const foremost = (style, lod) => {
    const hair = hairOf(style, lod),
      crown = Math.max(...hair.map(p => p[1]));
    return Math.max(...hair.filter(([, y]) => y < crown - 0.19).map(p => p[2]));
  };
  for (const lod of LEVELS) assert.ok(foremost('half up', lod) < foremost('lob', lod) - 0.03, `${lod}`);
});

test('a bun is seen from farther off', () => {
  for (const lod of LEVELS) assert.ok(least(hairOf('bun', lod), 2) < least(hairOf('pixie', lod), 2) - 0.008);
});

test('a brow of today thins out point by point, and hair in a crowd drawn so runs out into the skin', () => {
  const look = { person: {}, garb: 'tunic', wears: [], c1: 0x445566, hairStyle: 'fade', skin: 0xededed, hair: 0x0000e7, ofCrowd: true },
    tags = buildBody(look, 5, 3).parts.aTag,
    thin = new Set(Array.from(tags, v => Math.round(v * 100)).filter(v => v > 43 && v < 74));
  assert.ok(thin.size > 8, `${thin.size} steps between hair and skin`);
  assert.match(ownColours(0, true), /mix\(0\.7, 1\.0, bare\)/);
  assert.doesNotMatch(ownColours(0), /mix\(0\.7/);
});
