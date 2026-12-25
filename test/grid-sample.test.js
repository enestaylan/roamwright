import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bilinear,
  bilinearBlend,
  gridBilinear,
  gridCell,
  gridTriangleHeight,
  nearestGridIndex,
  triangleHeight,
  triangleHeightOf,
  triangleWeights,
} from '../geometry/land/grid-sample.js';

// A 4 x 3 grid of points 2 m apart whose first point is at (10, -6); its heights are no plane, so the two triangles of a cell differ.
const grid = { x0: 10, z0: -6, spacing: 2, stride: 4, rows: 3 };
const heights = Float32Array.from([0, 1, 4, 9, 2, 3, 5, 7, 8, 6, 1, 0]);

test('a place on a grid point reads that point, by either reading', () => {
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * 2,
        z = -6 + j * 2;
      // the last column and row are read from the cell before them, a hair short of its far corner
      const tolerance = i === 3 || j === 2 ? 1e-3 : 0;
      assert.ok(Math.abs(gridTriangleHeight(grid, heights, x, z) - heights[j * 4 + i]) <= tolerance);
      assert.ok(Math.abs(gridBilinear(grid, heights, x, z) - heights[j * 4 + i]) <= tolerance);
      assert.equal(nearestGridIndex(grid, x + 0.4, z - 0.4), j * 4 + i);
    }
});

test('the triangle reading follows the diagonal from the corner along X to the corner along Z', () => {
  // cell (0, 0) has corners 0, 1 (along X), 2 (along Z) and 3 (across)
  assert.equal(triangleHeight(heights, 4, 0, 0.25, 0.25), 0 + 0.25 * 1 + 0.25 * 2);
  assert.equal(triangleHeight(heights, 4, 0, 0.75, 0.75), 3 + 0.25 * (2 - 3) + 0.25 * (1 - 3));
  // on the diagonal both triangles agree
  assert.equal(triangleHeight(heights, 4, 0, 0.5, 0.5), 1.5);
  // the blend of four corners differs from the triangles off the diagonal: the cell is no plane
  assert.equal(bilinear(heights, 4, 0, 0.5, 0.5), 1.5);
  assert.notEqual(bilinear(heights, 4, 1, 0.25, 0.25), triangleHeight(heights, 4, 1, 0.25, 0.25));
  assert.equal(bilinearBlend(1, 4, 3, 5, 0.25, 0.25), bilinear(heights, 4, 1, 0.25, 0.25));
});

test('heights worked out on demand read as an array does, asking for three corners only', () => {
  for (const [a, b] of [
    [0.1, 0.2],
    [0.9, 0.6],
    [0.5, 0.5],
  ]) {
    const asked = [];
    const corner = (di, dj) => {
      asked.push(di + 2 * dj);
      return heights[5 + di + dj * 4];
    };
    assert.equal(triangleHeightOf(corner, a, b), triangleHeight(heights, 4, 5, a, b));
    assert.equal(asked.length, 3);
    assert.ok(!asked.includes(a + b <= 1 ? 3 : 0));
  }
});

test("a cell's weights add to one and give the triangle's height", () => {
  const w = [0, 0, 0, 0];
  for (const [a, b] of [
    [0.2, 0.3],
    [0.7, 0.8],
  ]) {
    triangleWeights(a, b, w);
    assert.ok(Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < 1e-12);
    const k = 5,
      weighed = w[0] * heights[k] + w[1] * heights[k + 1] + w[2] * heights[k + 4] + w[3] * heights[k + 5];
    assert.ok(Math.abs(weighed - triangleHeight(heights, 4, k, a, b)) < 1e-12);
  }
});

test('a place past the grid reads its edge', () => {
  const cell = { i: 0, j: 0, a: 0, b: 0, k: 0 };
  assert.deepEqual(gridCell(grid, -50, -50, 1e-4, cell), { i: 0, j: 0, a: 0, b: 0, k: 0 });
  gridCell(grid, 500, 500, 1e-4, cell);
  assert.equal(cell.i, 2);
  assert.equal(cell.j, 1);
  assert.equal(cell.k, 6);
  assert.ok(cell.a > 0.999 && cell.b > 0.999);
  assert.equal(gridTriangleHeight(grid, heights, -50, -6), 0);
  assert.equal(nearestGridIndex(grid, 500, 500), 11);
  assert.equal(nearestGridIndex(grid, -500, -500), 0);
});

test('a square grid needs no row count', () => {
  const square = { x0: 0, z0: 0, spacing: 1, stride: 3 };
  const values = Float32Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(gridBilinear(square, values, 0.5, 1.5), 5);
  assert.equal(nearestGridIndex(square, 9, 9), 8);
});
