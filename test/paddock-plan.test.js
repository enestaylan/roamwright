import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mulberry32 } from '../math/random.js';
import { planPaddocks } from '../geometry/paddock-plan.js';
import { indexRoads } from '../geometry/road-index.js';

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
