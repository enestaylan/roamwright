import assert from 'node:assert/strict';
import test from 'node:test';
import { createNearRelief, NEAR_RELIEF_SHAPE } from '../geometry/land/land-near-relief.js';
import { wildness, wildnessBytes } from '../geometry/land/land-wildness.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const { vnoise } = createNoise(3);
const hash2 = createHash(3);
// A square land of 65 x 65 points 10 m apart about the origin, 5 m over its water, with a road along Z = 0.
const stride = 65,
  grid = { x0: -320, z0: -320, spacing: 10, stride, rows: stride },
  count = stride * stride,
  heights = new Float32Array(count).fill(5),
  far = new Float32Array(count).fill(999),
  roadDistance = Float32Array.from({ length: count }, (_, k) => Math.abs(grid.z0 + Math.floor(k / stride) * 10)),
  reach = { above: [1, 3], road: [20, 60], river: [10, 30], place: [40, 90], site: [30, 60], edge: [20, 50], clear: 10 },
  at = (x, z) => Math.round((z - grid.z0) / 10) * stride + Math.round((x - grid.x0) / 10),
  land = { grid, heights, waterLevel: 0, roadDistance, riverDistance: far, reach };

test('ground is wild away from roads, places, scenes, farmland, water and the edge', () => {
  const wild = wildness({
    ...land,
    places: [{ x: 200, z: 200 }],
    sites: [[-200, 200]],
    clear: { x: -260, z: -260, w: 80, d: 60 },
  });
  assert.equal(wild.length, count);
  assert.equal(wild[at(0, 150)], 1, 'open ground');
  assert.equal(wild[at(0, 0)], 0, 'on the road');
  assert.ok(wild[at(0, 40)] > 0 && wild[at(0, 40)] < 1, 'beside it');
  assert.equal(wild[at(200, 200)], 0, 'in a town');
  assert.equal(wild[at(-200, 200)], 0, "on a scene's ground");
  assert.equal(wild[at(-220, -230)], 0, 'in the farmland');
  assert.equal(wild[at(-320, 150)], 0, "at the land's edge");
  assert.ok(wild.every(w => w >= 0 && w <= 1));
});

test('low ground by the water, and what a land says is not open, stay tame', () => {
  const low = heights.slice();
  low[at(100, 150)] = 0.5;
  const wild = wildness({ ...land, heights: low, open: x => (x < 0 ? 0 : 1) });
  assert.equal(wild[at(100, 150)], 0);
  assert.equal(wild[at(120, 150)], 1);
  assert.equal(wild[at(-100, 150)], 0);
  // the slow term is read between the points of a coarser grid: it changes over a cell of it, not at a line
  assert.equal(wild[at(-10, 150)], 0.5, 'half way between a coarse point that is open and one that is not');
  assert.deepEqual(wildness({ ...land, heights: low, open: x => (x < 0 ? 0 : 1), coarse: 4 })[at(120, 150)], 1);
});

test('a wildness is kept as bytes', () => {
  assert.deepEqual([...wildnessBytes(Float32Array.from([0, 0.5, 1, 0.999]))], [0, 128, 255, 255]);
});

test('the relief near the eye lies only on wild ground and is small', () => {
  const relief = createNearRelief({ vnoise, hash2 }),
    mask = wildnessBytes(wildness(land)),
    flat = new Float32Array(count * 3),
    steep = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    flat[k * 3 + 1] = 1;
    steep[k * 3] = 0.6;
    steep[k * 3 + 1] = 0.8;
  }
  assert.equal(relief(grid, new Uint8Array(0), flat, 0, 150, 5), 0, 'a land with no mask has none');
  assert.equal(relief(grid, mask, flat, 3, 0, 5), 0, 'none on the road');
  let least = 0,
    most = 0,
    stones = 0;
  for (let i = 0; i < 3000; i++) {
    const x = (hash2(i, 0, 9) - 0.5) * 300,
      z = 120 + hash2(i, 1, 9) * 100,
      onFlat = relief(grid, mask, flat, x, z, 5);
    least = Math.min(least, onFlat);
    most = Math.max(most, onFlat);
    if (relief(grid, mask, steep, x, z, 5) > 0.3) stones++;
  }
  assert.ok(least < -0.05 && least > -0.5, `hummocks dip a hand or two (${least})`);
  assert.ok(most > 0.1 && most < 0.6, `and rise as much, with a stone here and there (${most})`);
  assert.ok(stones > 0, 'a steep slope has steps and more stones');
  // the same place, the same relief; another shape, another relief
  assert.equal(relief(grid, mask, flat, 41.5, 160.25, 5), relief(grid, mask, flat, 41.5, 160.25, 5));
  const higher = createNearRelief({ vnoise, hash2, shape: { hummock: { ...NEAR_RELIEF_SHAPE.hummock, height: 1.2 } } });
  assert.notEqual(higher(grid, mask, flat, 41.5, 160.25, 5), relief(grid, mask, flat, 41.5, 160.25, 5));
});
