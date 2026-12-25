import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { beyondWalls, planPaddocks } from '../geometry/towns/paddock-plan.js';
import { indexRoads, nearestOnRoads, roadDistances } from '../geometry/towns/road-index.js';

const hash = (i, j, salt) => {
  const s = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

test('a road index finds the roads within reach of their edges, and nothing beyond', () => {
  const near = indexRoads([
    {
      w: 6,
      pts: [
        [0, 0],
        [200, 0],
      ],
    },
  ]);
  assert.equal(near(100, 7, 5), true, '3 m of half-width and 4 m of reach');
  assert.equal(near(100, 9, 5), false);
  assert.equal(near(260, 0, 5), false, "past the road's end");
});

test('a road index adds, removes and restores temporary clearings without disturbing permanent roads', () => {
  const near = indexRoads([
    {
      w: 6,
      pts: [
        [0, 0],
        [200, 0],
      ],
    },
  ]);
  const clearing = near.add(
    [
      {
        w: 40,
        pts: [
          [100, 120],
          [160, 120],
        ],
      },
    ],
    false,
  );
  assert.equal(clearing.active, false);
  assert.deepEqual(clearing.bounds, [80, 100, 180, 140]);
  assert.equal(near(130, 120, 3), false, 'inactive clearing leaves the ground open');
  assert.equal(clearing.remove(), false, 'removing an inactive clearing is a no-op');

  assert.equal(clearing.restore(), true);
  assert.equal(clearing.restore(), false, 'restoring twice is idempotent');
  assert.equal(clearing.active, true);
  assert.equal(near(130, 120, 3), true, 'restored clearing covers its interior');
  assert.equal(near(130, 142, 3), true, 'restored clearing reaches past its half-width by clear');
  assert.equal(near(130, 145, 3), false, 'beyond half-width plus clear');
  assert.equal(near(100, 5, 3), true, 'permanent road stays indexed');

  assert.equal(clearing.remove(), true);
  assert.equal(clearing.active, false);
  assert.equal(near(130, 120, 3), false, 'removed clearing gives the ground back');
  assert.equal(near(100, 5, 3), true, 'permanent road still stands after clearing removal');
});

test('road distances measure to the nearest middle line, across cells, and are Infinity past their reach', () => {
  const distance = roadDistances([
    {
      w: 6,
      pts: [
        [0, 0],
        [200, 0],
      ],
    },
    {
      w: 4,
      pts: [
        [100, -150],
        [100, 150],
      ],
    },
  ]);
  assert.equal(distance(50, 7), 7);
  assert.equal(distance(103, 60), 3, 'the nearer of two roads');
  assert.equal(distance(205, 0), 5, "past the road's end, to its end");
  assert.equal(distance(60, 63.5), 40, 'from a cell next to the roads');
  assert.equal(distance(-300, 300), Infinity);
});

test('the nearest point on any road is found however far, with its road and the way it runs', () => {
  const east = {
      w: 6,
      pts: [
        [0, 0],
        [200, 0],
      ],
    },
    north = {
      w: 4,
      pts: [
        [100, -150],
        [100, 150],
      ],
    },
    near = nearestOnRoads([east, north], 40, 50);
  assert.deepEqual([near.x, near.z, near.distance, near.road, near.along], [40, 0, 50, east, [1, 0]]);
  const far = nearestOnRoads([east, north], 160, 120);
  assert.deepEqual([far.x, far.z, far.distance, far.road, far.along], [100, 120, 60, north, [0, 1]]);
  assert.equal(nearestOnRoads([], 0, 0), null);
});

test('a place is measured out past the walls of a town, and is 0 within them', () => {
  const plan = { half: 100, depth: 200 };
  assert.equal(beyondWalls(plan, 0, 100), 0);
  assert.equal(beyondWalls(plan, 130, 100), 30, 'beside it');
  assert.equal(beyondWalls(plan, 0, -40), 40, 'before its front');
  assert.equal(beyondWalls(plan, -150, 260), 60, 'off a back corner, the further of the two');
});

test('paddocks are walled outside the town, off the roads, and grazed only where not ploughed', () => {
  const frame = { plan: { half: 60, depth: 100 }, world: (u, v) => [u, v] },
    road = indexRoads([
      {
        w: 6,
        pts: [
          [-500, -200],
          [500, -200],
        ],
      },
    ]),
    spec = {
      from: 20,
      to: 300,
      field: [100, 80],
      herds: 1,
      beasts: [{ build: 'cow', share: 1, herd: [4, 6], size: [1, 1], room: 0.7, coats: [7] }],
    },
    { walls, fields, herds } = planPaddocks(spec, frame, {
      clear: (x, z) => !road(x, z, 4),
      dry: () => true,
      ploughed: x => x > 150,
      ground: () => 0,
      hash,
      random: mulberry32(3),
    });
  assert.ok(fields > 8 && walls.length > 50);
  for (const { a, b } of walls) {
    const mx = (a[0] + b[0]) / 2,
      mz = (a[1] + b[1]) / 2;
    assert.ok(!road(mx, mz, 4), 'no wall on the road');
    assert.ok(Math.abs(mx) >= 60 || mz <= 0 || mz >= 100, 'no wall inside the town');
  }
  for (const pen of herds.get('cow')) assert.ok(pen.x <= 150 + 100, 'no herd in a ploughed field');
});
