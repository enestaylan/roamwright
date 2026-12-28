// The city beyond a quarter: on its grid, where it may stand, its known towers in their places and free of others, the same for the same seed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHouse } from '../geometry/towns/city-building.js';
import { LEVEL } from '../geometry/towns/city-window.js';
import { planSkyline } from '../geometry/towns/skyline.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const grid = { seed: 4, turn: 0.5, block: [240, 60], streets: [28, 20], reach: 700, inner: 200 },
  tower = { x: 300, z: -400, height: 470, wide: 30, age: 5 };

test('every house runs the right way round, within reach, and none where it may not', () => {
  const isFree = x => x < 100,
    houses = planSkyline({ ...grid, isFree });
  assert.ok(houses.length > 60);
  for (const { footprint, x, z } of houses) {
    assert.ok(polygonArea(footprint) > 0);
    assert.ok(footprint.every(([px]) => px < 100));
    const away = Math.hypot(x, z);
    assert.ok(away < 720 && away > 190);
  }
  assert.deepEqual(planSkyline({ ...grid, isFree }), houses);
});

test('a known tower stands alone in its place, as high as it is', () => {
  const [known, ...others] = planSkyline({ ...grid, towers: [tower] });
  assert.deepEqual([Math.round(known.x), Math.round(known.z), known.height], [300, -400, 470]);
  assert.ok(!others.some(({ footprint }) => insidePolygon(footprint, 300, -400)));
  assert.ok(buildHouse(known, { level: LEVEL.far }).walls.faces > 20);
  assert.equal(planSkyline({ reach: 0, towers: [tower] }).length, 1);
});

test('an old low city is another city by its numbers alone', () => {
  const low = planSkyline({ ...grid, block: [70, 45], streets: [12, 10], heights: [9, 22], tall: { share: 0.05, heights: [50, 80] } }),
    heights = low.map(({ height }) => height).sort((a, b) => a - b);
  assert.ok(heights[Math.floor(heights.length / 2)] < 22);
  assert.ok(heights.at(-1) > 50 && heights.at(-1) < 80);
});
