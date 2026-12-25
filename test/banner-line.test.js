import assert from 'node:assert/strict';
import test from 'node:test';
import { BANNER_LINE, bannersAlong, lampBanner, sagPoints } from '../geometry/cloth/banner-line.js';
import { mulberry32 } from '../math/numbers/random.js';

test('a sagging line ends at its two ends and hangs lowest at mid-span by its sag', () => {
  const a = [0, 6, 0],
    b = [8, 5, 2],
    points = sagPoints(a, b, 0.6, 8);
  assert.equal(points.length, 9);
  assert.deepEqual(points[0], a);
  assert.deepEqual(points[8], b);
  const drops = points.map((p, k) => a[1] + ((b[1] - a[1]) * k) / 8 - p[1]);
  assert.equal(drops.indexOf(Math.max(...drops)), 4);
  assert.ok(Math.abs(drops[4] - 0.6) < 1e-12);
});

test('a banner line is the same for the same seed, its cloths hung clear of its ends and under it', () => {
  const a = [0, 7, 0],
    b = [0, 6.5, -9];
  const one = bannersAlong(a, b, mulberry32(7)),
    two = bannersAlong(a, b, mulberry32(7));
  assert.deepEqual(one, two);
  assert.ok(one.banners.length >= 6, `${one.banners.length} banners on a 9 m line`);
  for (const p of one.banners) {
    assert.ok(['x', 'y', 'z', 'sx', 'sy', 'sz', 'ry', 'rz'].every(k => Number.isFinite(p[k])));
    assert.ok(p.z < -BANNER_LINE.gap * 0.5 && p.z > -9 + BANNER_LINE.gap * 0.5, 'clear of the walls');
    assert.ok(p.y + p.sy * Math.cos(p.rz) <= 7 + 1e-9, 'hangs under the line');
    assert.ok(BANNER_LINE.dyes.includes(p.col));
  }
  assert.notDeepEqual(bannersAlong(a, b, mulberry32(8)), one);
});

test('a line too short for a cloth carries none', () => {
  assert.equal(bannersAlong([0, 5, 0], [0.6, 5, 0], mulberry32(1)).banners.length, 0);
  assert.equal(bannersAlong([0, 5, 0], [0, 5, 0], mulberry32(1)).banners.length, 0);
});

test('a lamp banner hangs from a bracket jutting the way the post turns, below its head', () => {
  const post = { x: 3, y: 1, z: 4, h: 4.5, yaw: Math.PI / 2 };
  const [bracket, cloth] = lampBanner(post, mulberry32(3));
  assert.ok(bracket.z < post.z && Math.abs(bracket.x - post.x) < 1e-12, 'a quarter turn juts north');
  assert.ok(bracket.y + bracket.sy < post.y + post.h);
  assert.ok(Math.abs(cloth.y + cloth.sy - bracket.y) < 1e-12, 'the cloth hangs from the bracket');
  assert.ok(cloth.y > post.y, 'clear of the street');
});
