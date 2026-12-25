import test from 'node:test';
import assert from 'node:assert/strict';
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { distanceToRectangle, rectangleCorners, rectanglePenetration, rectanglesOverlap } from 'roamwright/math/plane/rectangles.js';
import { createDeckSurface } from 'roamwright/motion/solids/deck-surface.js';
import { deckTop } from 'roamwright/motion/solids/spaces.js';

test('append-only point queries visit in grid order, widen by size and distinguish distant cells', () => {
  const points = [
    { x: 4, z: 0, r: 0 },
    { x: -1, z: 0, r: 0 },
    { x: -2, z: 1, r: 0 },
  ];
  const grid = new PointBuckets(points, 4, item => item.r);
  assert.equal(
    grid.find(0, 0, 4, () => true),
    points[1],
  );
  assert.ok(!grid.some(17, 1, 0, () => true));
  points.push({ x: 12, z: 1, r: 6 });
  assert.equal(
    grid.find(17, 1, 0, p => Math.hypot(p.x - 17, p.z - 1) <= p.r, true),
    points[3],
  );
  const far = { x: 0, z: 8192 * 4, r: 0 };
  points.push(far);
  assert.ok(!grid.some(4, 0, 0, p => p === far));
  assert.equal(
    grid.find(far.x, far.z, 0, () => true),
    far,
  );
});

test('rectangle distances and strict overlaps agree at rotated corners and distant coordinates', () => {
  const box = (x, z, w, d, turn = 0) => rectangleCorners(x, z, w, d, turn);
  assert.equal(distanceToRectangle(2, 3, 1, 2, Math.PI / 2, 2, 3), 0);
  assert.equal(distanceToRectangle(2, 3, 1, 2, Math.PI / 2, 6, 3), 2);
  assert.ok(rectanglesOverlap(box(1e10, 2, 4, 3), box(1e10 + 2.5, 2, 2, 2, 0.4)));
  assert.ok(!rectanglesOverlap(box(0, 0, 2, 2), box(2, 0, 2, 2)));
  assert.ok(!rectanglesOverlap(box(0, 0, 2, 2), box(0, 3, 2, 2, 0.75)));
});

test('bounded terrain indexes later decks and matches direct heights on rotated, stacked and sloping surfaces', () => {
  const decks = [],
    terrain = (x, z) => x / 12 - z / 17;
  const height = createDeckSurface(decks, terrain, { x0: -11, z0: -9, size: 20, cellSize: 2 });
  assert.equal(height(1, 1), terrain(1, 1));
  for (const [x, z, hx, hz, y, angle, k] of [
    [1, 1, 3, 7, 3, 0.37, 0.2],
    [2, 2, 2, 1, 5, 0, 0],
    [-10, -7, 3, 4, -5, 0, -1],
  ]) {
    decks.push({ x, z, hx, hz, y, k, c: Math.cos(angle), s: Math.sin(angle) });
    for (let col = -11; col < 9; col += 0.5)
      for (let row = -9; row < 11; row += 0.5) assert.equal(height(col, row), Math.max(terrain(col, row), deckTop(decks, col, row)));
  }
  assert.equal(height(-12, -7), terrain(-12, -7));
});

test('a moving deck follows its hull into another cell', () => {
  const bridge = { x: 1, z: -2, y: 3, c: 1, s: 0, hx: 1, hz: 2, moving: true };
  const height = createDeckSurface([bridge], () => 0, { x0: -20, z0: -20, size: 40, cellSize: 4 });
  assert.equal(height(1, -2), 3);
  bridge.x = 12;
  assert.equal(height(1, -2), 0);
  assert.equal(height(12, -2), 3);
  bridge.y = -1e9;
  assert.equal(height(12, -2), 0);
  bridge.x = 21;
  bridge.y = 3;
  assert.equal(height(21, -2), 0);
});

test('rectangles press into each other by the least overlap over their edge axes, turned or not', () => {
  const rect = (u, v, turn, hw, hd) => ({ u, v, au: Math.cos(turn), av: Math.sin(turn), hw, hd });
  assert.ok(Math.abs(rectanglePenetration(rect(0, 0, 0, 1, 1), rect(1.5, 0, 0, 1, 1)) - 0.5) < 1e-12);
  assert.ok(Math.abs(rectanglePenetration(rect(0, 0, 0, 1, 1), rect(2, 0, 0, 1, 1))) < 1e-12, 'side by side they touch');
  assert.ok(rectanglePenetration(rect(0, 0, 0, 1, 1), rect(3, 0, 0, 1, 1)) < 0);
  // a diamond's corner reaches (sqrt 2 - 1) past its middle's reach: down onto a square's top face
  const corner = rectanglePenetration(rect(0, 0, 0, 1, 1), rect(0, 2.2, Math.PI / 4, 1, 1));
  assert.ok(Math.abs(corner - (Math.SQRT2 - 1.2)) < 1e-12);
  // the depth axis is the width axis turned a quarter: a long rectangle turned a quarter is the tall one
  assert.ok(Math.abs(rectanglePenetration(rect(0, 0, Math.PI / 2, 4, 1), rect(0, 4.5, 0, 1, 1)) - 0.5) < 1e-12);
  assert.ok(Math.abs(rectanglePenetration(rect(1e7, -3e6, 0.3, 2, 1), rect(1e7, -3e6, 0.3, 2, 1)) - 2) < 1e-6);
});
