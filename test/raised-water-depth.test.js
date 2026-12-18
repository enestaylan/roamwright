import assert from 'node:assert/strict';
import test from 'node:test';
import { raisedWaterDepth, readWaterDepth } from '../geometry/land-sheet.js';

// A basin falling from 10 m at its west edge to 2 m at its east, a raised water at 6 m over it.
const options = { x0: 100, z0: -40, cols: 41, rows: 21, step: 2, level: 6, ground: x => 10 - (x - 100) / 10 };

test('a raised water is as deep as its level over the ground, and stands clear where the ground rises above it', () => {
  const depth = raisedWaterDepth(options),
    at = (i, j) => readWaterDepth(depth, j * options.cols + i);
  assert.equal(depth.length, 41 * 21 * 4);
  assert.ok(Math.abs(at(36, 10) - (6 - (10 - 72 / 10))) < 0.05, 'four metres and some over the low ground');
  assert.ok(at(5, 10) < 0, 'none over the high ground');
  assert.equal(depth[(10 * 41 + 36) * 4 + 3], 0, 'inland water, not the sea');
});

test('a raised water fades out over its shore inside the rectangle', () => {
  const depth = raisedWaterDepth({ ...options, shore: 8 }),
    at = (i, j) => readWaterDepth(depth, j * options.cols + i);
  assert.ok(at(40, 10) < 0, 'dry at the edge');
  assert.ok(at(38, 10) < at(36, 10), 'shallower towards it');
  assert.ok(Math.abs(at(36, 10) - readWaterDepth(raisedWaterDepth(options), 10 * 41 + 36)) < 0.05, 'whole past the shore');
});

test('a side given no shore is left open, the others fade', () => {
  const depth = raisedWaterDepth({ ...options, shore: { west: 8, north: 8, south: 8 } }),
    whole = raisedWaterDepth(options),
    at = (bytes, i, j) => readWaterDepth(bytes, j * options.cols + i);
  assert.ok(Math.abs(at(depth, 40, 10) - at(whole, 40, 10)) < 0.05, 'whole to the open east edge');
  assert.ok(at(depth, 40, 0) < 0, 'dry where the open side meets a shore');
  assert.deepEqual(
    raisedWaterDepth({ ...options, shore: 8 }),
    raisedWaterDepth({ ...options, shore: { west: 8, east: 8, north: 8, south: 8 } }),
  );
});

test('the ground is read once for a shore laid from the same points', () => {
  const heights = new Float32Array(41 * 21);
  let asked = 0;
  const depth = raisedWaterDepth({
    ...options,
    heights,
    ground: x => {
      asked++;
      return 10 - (x - 100) / 10;
    },
  });
  assert.equal(asked, 41 * 21, 'every point once');
  assert.ok(Math.abs(heights[10 * 41 + 36] - (10 - 72 / 10)) < 1e-6, 'the height at a point, as a float');
  assert.deepEqual(depth, raisedWaterDepth(options), 'the channel as it was');
});
