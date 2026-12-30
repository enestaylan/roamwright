// Roadside planting follows a curve even where each piece is shorter than the spacing. Nearby trunks and houses keep their ground.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insideFootprints } from '../geometry/ground/point-buckets.js';
import { treeRows, treeStems } from '../geometry/maps/map-woods.js';

test('a long or overlapping footprint holds even in a cell with none of its corners', () => {
  const built = insideFootprints(
    [
      [
        [-60, -20],
        [65, -20],
        [65, 20],
        [-60, 20],
      ],
      [
        [-5, 0],
        [10, 0],
        [10, 30],
        [-5, 30],
      ],
      [],
    ],
    8,
  );
  assert.ok(built(-32, -1));
  assert.ok(built(0, 8));
  assert.ok(built(1, 27));
  assert.ok(!built(-6, 22));
});

test('short pieces keep a row on the right and a gap in it leaves the others unchanged', () => {
  const line = Array.from({ length: 81 }, (_, i) => (i <= 40 ? [0, -i] : [i - 40, -40])),
    rows = [{ line, kinds: ['pine', 'ash'], apart: 5, aside: 4, size: [0.6, 0.9] }],
    all = treeRows(rows),
    isOpen = (x, z) => z > -15 || z < -25,
    kept = treeRows(rows, { isOpen });
  assert.ok(all.length >= 13 && kept.length < all.length);
  assert.deepEqual(
    kept,
    all.filter(({ x, z }) => isOpen(x, z)),
  );
  for (const { x, z, size } of kept) {
    assert.ok(Math.abs(x - 4) < 1e-8 || Math.abs(z + 36) < 1e-8);
    assert.ok(size >= 0.6 && size <= 0.9);
  }
});

test('later rows avoid previous and existing trees, including across cell boundaries', () => {
  const row = {
      line: [
        [0, 0],
        [0, -100],
      ],
      aside: -6,
      loose: 0.6,
      kinds: ['ash'],
      apart: 4,
      clear: 3,
    },
    trees = [-6, 0, -12, 1, 0, -6, 0, -60, 1, 0],
    planted = treeRows([row, row], { trees });
  assert.ok(planted.length > 15);
  const other = [
    { x: -6, z: -12 },
    { x: -6, z: -60 },
  ];
  for (const tree of planted) {
    assert.ok(tree.x < -5.39 && tree.x > -6.61);
    for (const { x, z } of other) assert.ok(Math.hypot(x - tree.x, z - tree.z) >= 3);
    other.push(tree);
  }
  assert.throws(() => treeRows([{ ...row, apart: 0 }]), RangeError);
});

test('a new stand keeps the space of existing stems even just beyond its edge', () => {
  const trees = Float32Array.of(4, 10, -2, 1, 0.5, 8, 9, 6, 1, 0.2, 5, 12, 13, 1, 0.9),
    rect = { x0: 0, z0: 0, x1: 10, z1: 10 };
  assert.deepEqual(treeStems(trees, { rect, r: 2 }), [
    { x: 4, z: -2, r: 2 },
    { x: 8, z: 6, r: 2 },
  ]);
  assert.deepEqual(
    treeStems(trees).map(({ z }) => z),
    [-2, 6, 13],
  );
});
