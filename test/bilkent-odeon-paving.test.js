import assert from 'node:assert/strict';
import test from 'node:test';
import { COURT, LEVELS } from '../examples/bilkent/odeon/figures.js';
import { buildForecourt } from '../examples/bilkent/odeon/forecourt.js';
import { createMason } from '../examples/bilkent/odeon/mason.js';
import { SURFACE } from '../geometry/builder/city-surface.js';

test('both Odeon yards have one continuous walkable surface across the bands, slabs and drain', () => {
  const built = createMason(),
    bare = createMason({ isBare: true }),
    paving = [],
    drains = new Set();
  buildForecourt(bare);
  buildForecourt({
    ...built,
    floor(...args) {
      const first = built.faces.faces * 4;
      built.floor(...args);
      const { points, y1 } = built.solids.at(-1);
      assert.ok(y1 === LEVELS.court || y1 === LEVELS.plaza);
      const surface = built.faces.kind[4 * first];
      if (surface === SURFACE.drain) drains.add(args[2]);
      assert.deepEqual(bare.solids[built.solids.length - 1], built.solids.at(-1));
      for (let i = first; i < first + 4; i++) {
        assert.equal(built.faces.position[3 * i + 1], Math.fround(y1));
        if (surface === SURFACE.drain) {
          const halfWidth = built.faces.kind[4 * i + 1] / 200;
          assert.ok(Math.abs(Math.abs(built.faces.along[2 * i]) - halfWidth) < 1e-5);
        }
      }
      if (y1 === LEVELS.plaza) {
        const xs = points.map(([x]) => x),
          zs = points.map(([, z]) => z);
        paving.push({ west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) });
      }
    },
  });
  assert.equal(drains.size, 2, 'along the foot of the steps and round the cheek');
  // Between consecutive tile edges the section is constant. Every strip meets the next exactly once.
  for (const [start, end] of [
    [COURT.north, COURT.planters[0][1]],
    [COURT.planters[1][3], COURT.south],
  ]) {
    const edges = new Set([start, end]);
    for (const { north, south } of paving) for (const z of [north, south]) if (z > start && z < end) edges.add(z);
    const cuts = [...edges].sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const z = (cuts[i - 1] + cuts[i]) / 2;
      const strips = paving.filter(row => row.north < z && row.south > z).sort((a, b) => a.west - b.west);
      let edge = 9;
      for (const { west, east } of strips) {
        assert.ok(Math.abs(west - edge) < 1e-6, `gap or overlap at ${edge}, ${z}`);
        edge = east;
      }
      assert.equal(edge, 47);
    }
  }
});
