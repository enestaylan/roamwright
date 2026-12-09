import assert from 'node:assert/strict';
import test from 'node:test';
import { createScatterGrid } from 'roamwright/geometry/scatter-grid.js';

function harness(rings) {
  const points = rings.map(() => new Map());
  const touched = rings.map(() => new Set());
  const snapshots = [];
  const started = [];
  let fillCalls = 0;
  const update = createScatterGrid({
    rings,
    hash: (_x, _z, seed) => seed * 0.25,
    seeds: [1, 2],
    start(level) {
      started.push(level);
      points[level].clear();
    },
    move(level, from, to) {
      points[level].set(to, points[level].get(from));
      points[level].delete(from);
      touched[level].add(to);
    },
    fill(level, index, x, z, _a, _b, ix, iz) {
      fillCalls++;
      if ((ix + iz) % 2) {
        points[level].delete(index);
        return false;
      }
      touched[level].add(index);
      points[level].set(index, [x, z]);
      return true;
    },
    finish(grids) {
      for (let level = 0; level < grids.length; level++) {
        const grid = grids[level];
        const covered = new Set();
        let previousEnd = -1;
        for (let i = 0; i < grid.rangeCount; i++) {
          const start = grid.ranges[i * 2];
          const count = grid.ranges[i * 2 + 1];
          assert.ok(start >= 0 && count > 0 && start + count <= grid.cells.length, 'each upload range is inside its ring');
          if (previousEnd >= 0) assert.ok(start - previousEnd >= 32, 'a run breaks only where 32 slots or more stand unchanged');
          for (let slot = start; slot < start + count; slot++) covered.add(slot);
          previousEnd = start + count;
        }
        assert.ok(
          [...touched[level]].every(slot => covered.has(slot)),
          'the coalesced ranges cover every changed slot',
        );
        touched[level].clear();
      }
      snapshots.push(grids.map(grid => [grid.count, grid.inner, grid.outer, grid.rangeCount]));
    },
  });
  const active = () => points.map(level => [...level.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  return {
    update,
    active,
    snapshots,
    started,
    calls: () => ({ fillCalls }),
  };
}

function expected(rings, x, z, density = 1) {
  const levels = [];
  for (const ring of rings) {
    const half = Math.round(ring.half * density);
    const centreColumn = Math.floor(x / ring.cell);
    const centreRow = Math.floor(z / ring.cell);
    const points = [];
    for (let row = centreRow - half; row < centreRow + half; row++)
      for (let col = centreColumn - half; col < centreColumn + half; col++) {
        if ((col + row) % 2) continue;
        points.push([(col + 0.25) * ring.cell, (row + 0.5) * ring.cell]);
      }
    levels.push(points.sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  }
  return levels;
}

test('scatter levels refill only entering strips and reproduce every old world cell on return', () => {
  const rings = [
    { cell: 1, half: 3, refill: 1 },
    { cell: 2, half: 4, refill: 3 },
  ];
  const grid = harness(rings);
  assert.equal(grid.update(0, 0), true);
  assert.deepEqual(grid.active(), expected(rings, 0, 0));
  assert.deepEqual(
    grid.snapshots.at(-1).map(row => row.slice(0, 3)),
    [
      [18, 0, 2],
      [32, 2, 5],
    ],
  );
  assert.deepEqual(grid.calls(), { fillCalls: 100 });
  const original = grid.active();

  assert.equal(grid.update(0.3, 0.2), false);
  assert.equal(grid.calls().fillCalls, 100);
  assert.equal(grid.update(1.1, 0), true);
  assert.equal(grid.calls().fillCalls, 106, 'one six-cell row replaces the old fine refill of 36 cells');
  assert.deepEqual(grid.active(), expected(rings, 1.1, 0));
  assert.deepEqual(grid.started, [0, 1], 'a strip refill does not clear a level');

  assert.equal(grid.update(0, 0), true);
  assert.equal(grid.calls().fillCalls, 112);
  assert.deepEqual(grid.active(), original);
  assert.equal(grid.update(0, 0, 0), true);
  assert.deepEqual(grid.snapshots.at(-1), [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  assert.equal(grid.calls().fillCalls, 112, 'an empty density has no candidates');
  assert.equal(grid.update(0, 0, 1), true);
  assert.equal(grid.calls().fillCalls, 212);
  assert.deepEqual(grid.active(), original);
});

test('negative and diagonal moves handle wrapped slots and count every departure once', () => {
  const rings = [{ cell: 1, half: 2, refill: 1 }];
  const grid = harness(rings);
  grid.update(0, 0);
  assert.equal(grid.update(-1.1, 1.1), true);
  assert.deepEqual(grid.calls(), { fillCalls: 26 });
  assert.deepEqual(grid.active(), expected(rings, -1.1, 1.1));
  assert.deepEqual(
    grid.snapshots.at(-1).map(row => row.slice(0, 3)),
    [[8, 0, 1]],
  );

  assert.equal(grid.update(10, 0), true, 'a jump at least a ring wide changes cells');
  assert.equal(grid.calls().fillCalls, 42, 'a whole-ring jump refills once, with no smaller valid strip');
  assert.deepEqual(grid.active(), expected(rings, 10, 0));
  assert.equal(grid.update(10, 0), false);
});

test('a varied path matches a fresh grid at every step', () => {
  const rings = [{ cell: 1.3, half: 3, refill: 1 }];
  const grid = harness(rings);
  for (const [x, z] of [
    [0, 0],
    [1.1, 0],
    [1.1, -1.1],
    [-2.2, 2.2],
    [0.2, 0.2],
    [-5.9, -4.9],
  ]) {
    grid.update(x, z);
    assert.deepEqual(grid.active(), expected(rings, x, z), `grid at ${x}, ${z}`);
  }
});

test('changed slots fewer than 32 apart share an upload run, and a run breaks only at a wider gap', () => {
  // A ring of 1600 cells, moved one column on: the runs its finish reports, as [start, count]
  const runsAfterOneColumn = accept => {
    let runs = null;
    const update = createScatterGrid({
      rings: [{ cell: 1, half: 20, refill: 1 }],
      hash: () => 0,
      seeds: [1, 2],
      fill(_level, _index, _x, _z, _h1, _h2, ix, iz) {
        return accept(ix, iz);
      },
      move() {},
      finish(grids) {
        const grid = grids[0];
        runs = Array.from({ length: grid.rangeCount }, (_, i) => [grid.ranges[i * 2], grid.ranges[i * 2 + 1]]);
      },
    });
    update(0, 0);
    update(1.1, 0);
    return runs;
  };
  // every cell taken: the column that left was every fortieth instance, so each of its slots is a run of its own
  const every = runsAfterOneColumn(() => true);
  assert.equal(every.length, 40);
  assert.ok(every.slice(0, 39).every(([start, count]) => count === 1 && start % 40 === 0));
  assert.deepEqual(every[39], [1560, 40]);
  // every other column taken: those slots stand 20 apart, under the gap, and the column that entered begins inside
  // their span, so the whole refill is one run
  assert.deepEqual(
    runsAfterOneColumn(ix => ix % 2 === 0),
    [[0, 800]],
  );
});

test('invalidate refills only overlapping rings and lets a changed placement rule apply at the same position', () => {
  let cleared = false;
  let fills = 0;
  let count = 0;
  const update = createScatterGrid({
    rings: [{ cell: 2, half: 4, refill: 4 }],
    hash: () => 0.5,
    seeds: [1, 2],
    fill(_level, _index, x, z) {
      fills++;
      return !(cleared && x >= 0 && x <= 4 && z >= 0 && z <= 4);
    },
    move() {},
    finish(grids) {
      count = grids[0].count;
    },
  });
  assert.equal(update(0, 0), true);
  const fullCount = count;
  assert.equal(fullCount, 64);

  // Far box misses [-8, 8] x [-8, 8]: no refill at the same position
  cleared = true;
  const beforeFar = fills;
  update.invalidate(100, 100, 120, 120);
  assert.equal(update(0, 0), false);
  assert.equal(fills, beforeFar);
  assert.equal(count, fullCount);

  // Overlapping box invalidates the ring and applies the clearing
  update.invalidate(0, 0, 4, 4);
  assert.equal(update(0, 0), true);
  assert.equal(count, fullCount - 4);

  // Unbounded invalidate restores all cells when clearing lifts
  cleared = false;
  update.invalidate();
  assert.equal(update(0, 0), true);
  assert.equal(count, fullCount);
});
