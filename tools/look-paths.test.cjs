'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { PATHS, flightPath, footing, standingSpot, townOf, walkPath } = require('./look-paths.cjs');
const { seededRandom } = require('./look-picker.cjs');

const flat = () => 0;
const from = { x: 5, z: -3 };
const strides = points => points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.z - points[i].z));

test('a standing spot stays within its ring, and each number gives its own', () => {
  for (let r = 0; r < 1; r += 0.013) {
    const { away, bearing, hour, night } = standingSpot(r);
    assert.ok(away >= PATHS.nearest && away <= PATHS.farthest && bearing >= 0 && bearing < 6.3);
    assert.ok(hour * 24 >= 7 && hour * 24 < 18, 'seen by daylight');
    assert.ok(night * 24 >= 18 || night * 24 < 6, 'or at dusk or night');
  }
  assert.notDeepEqual(standingSpot(0.3), standingSpot(0.4));
});

test('a walk lasts ten seconds at a walking pace, at a standing eye, the same for the same seed', () => {
  const { points, stopped } = walkPath({ from, ground: () => 4 }, seededRandom(2));
  assert.equal(points.length, 301);
  assert.ok(Math.abs(points.at(-1).t - 10) < 1e-9);
  assert.ok(points.every(p => p.y === 5.7));
  assert.ok(strides(points).every(s => s <= PATHS.pace / PATHS.rate + 1e-9));
  assert.ok(strides(points).reduce((a, b) => a + b) > 12);
  assert.equal(stopped, 0);
  assert.deepEqual(walkPath({ from, ground: () => 4 }, seededRandom(2)).points, points);
  assert.notDeepEqual(walkPath({ from, ground: () => 4 }, seededRandom(3)).points, points);
});

test('a walk never enters what blocks it, goes round a wall and up no cliff', () => {
  const wall = (x, z) => Math.abs(z - 2) < 0.6 && Math.abs(x - 5) < 6;
  const cliff = x => (x > 9 ? 12 : 0);
  for (let seed = 0; seed < 12; seed++) {
    const { points } = walkPath({ from, ground: cliff, blocked: wall }, seededRandom(seed));
    assert.ok(points.every(p => !wall(p.x, p.z) && p.x <= 9));
    assert.ok(strides(points).reduce((a, b) => a + b) > 6);
  }
});

test('a walker shut in stands and looks round, and the time is told', () => {
  const { points, stopped } = walkPath({ from, ground: flat, blocked: () => true }, seededRandom(1));
  assert.ok(stopped > 9.9);
  assert.ok(points.every(p => p.x === from.x && p.z === from.z));
  assert.ok(new Set(points.map(p => p.yaw.toFixed(1))).size > 20);
});

test('a walk turns back at its reach', () => {
  const { points } = walkPath({ from, ground: flat, reach: 4 }, seededRandom(4));
  assert.ok(points.every(p => Math.hypot(p.x - from.x, p.z - from.z) < 6.5));
});

test('a flight clears the hills it comes to, turns wide and keeps to its place', () => {
  const hills = (x, z) => 14 * Math.sin(x / 18) * Math.cos(z / 22);
  for (let seed = 0; seed < 12; seed++) {
    const points = flightPath({ from, ground: hills, reach: 60 }, seededRandom(seed));
    assert.equal(points.length, 301);
    assert.ok(points.every(p => p.y - hills(p.x, p.z) >= PATHS.flightLow - 1e-9));
    assert.ok(points.every(p => p.y - hills(p.x, p.z) <= PATHS.flightHigh + 30));
    assert.ok(points.slice(1).every((p, i) => Math.abs(Math.sin(p.yaw - points[i].yaw)) <= PATHS.flightTurn / PATHS.rate + 1e-6));
    assert.ok(points.every(p => Math.hypot(p.x - from.x, p.z - from.z) < 145));
  }
});

test('a flight keeps over the sea, not over its bed', () => {
  const bed = x => (x > 20 ? 3 : -40);
  for (let seed = 0; seed < 12; seed++)
    for (const { x, y } of flightPath({ from, ground: bed, waterLevel: 0.5, reach: 60 }, seededRandom(seed)))
      assert.ok(y >= Math.max(bed(x), 0.5) + PATHS.flightLow - 1e-9);
});

test('a place reached by sea is looked at over its town', () => {
  const ground = x => (x < 100 ? -20 : 4), // the shore, and a town behind it
    collide = (x, z) => Math.hypot(x - 180, z - 60) < 40;
  const town = townOf({ space: { ground, waterLevel: 0 }, collide }, { x: 0, z: 0 });
  assert.ok(Math.hypot(town.x - 180, town.z - 60) < 40, `${town.x}, ${town.z}`);
  assert.equal(townOf({ space: { ground, waterLevel: 0 } }, { x: 0, z: 0 }).x >= 100, true, 'or over the shore, where nothing is built');
  const dry = { x: 120, z: 0 },
    adrift = { x: -5000, z: 0 };
  assert.equal(townOf({ space: { ground, waterLevel: 0 }, collide }, dry), dry);
  assert.equal(townOf({ space: { ground, waterLevel: 0 }, collide }, adrift), adrift, 'with no land about, where one arrives');
});

test('a visitor stands within the bounds of the space, on dry ground, clear of what is in the way', () => {
  const ground = x => (x < -2 ? -1 : 0),
    collide = (x, z, r) => Math.hypot(x - 1, z) < 0.5 + r;
  const { blocked, drowned } = footing({ space: { ground, cx: 0, cz: 0, bx: 4, bz: 2, waterLevel: -0.5 }, collide });
  assert.deepEqual([blocked(0, 0), blocked(3, 0), blocked(3, 1.9)], [false, false, false]);
  assert.deepEqual([blocked(1.7, 0), blocked(4.1, 0), blocked(0, 2.1), blocked(-3, 0)], [true, true, true, true]);
  assert.deepEqual([drowned(-3, 0), drowned(3, 0)], [true, false]);
  const yard = footing({ space: { ground: () => 0, round: true, bound: 3 } });
  assert.deepEqual([yard.blocked(2.5, 2.5), yard.blocked(2, 2)], [true, false]);
});
