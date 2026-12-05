import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { landEdgeArrays, landEdgeGrid } from '../geometry/land-edge.js';
import { DEEP, FAR } from '../geometry/stream.js';
import { LAND_EDGE_GRAIN, landEdgeGeometry, landEdgeMesh, landEdgeSea } from '../rendering/land-edge-meshes.js';

// A square land 1200 m across at the origin: land 10 m up west of X = 100, falling to a sea floor 6 m down east of it.
const sheet = { x0: -600, z0: -600, size: 1200, spacing: 12 },
  heightAt = x => (x < 100 ? 10 : x < 160 ? 10 - ((x - 100) / 60) * 16 : -6),
  grid = landEdgeGrid({ sheet, heightAt, sea: 0 }),
  inside = value => value >= grid.first && value < grid.last,
  outside = (i, j) => !(inside(i) && inside(j)), // a cell is drawn unless it lies in the land's own square
  drawn = grid.n * grid.n - (grid.last - grid.first) ** 2, // the cells drawn
  points = (grid.n + 1) ** 2;

// What the card does after an upload: each array is let go.
function uploaded(geometry) {
  geometry.index.onUploadCallback.call(geometry.index);
  for (const attribute of Object.values(geometry.attributes)) attribute.onUploadCallback.call(attribute);
  return geometry;
}

test('a geometry over a land-edge grid holds every point at its height and two triangles to each drawn cell', () => {
  const geometry = landEdgeGeometry(grid, k => grid.height[k] || 0, outside),
    arrays = landEdgeArrays(grid, k => grid.height[k] || 0, outside);
  assert.deepEqual(Object.keys(geometry.attributes), ['position']);
  assert.deepEqual(geometry.attributes.position.array, arrays.position);
  assert.deepEqual(Array.from(geometry.index.array), arrays.index);
  assert.equal(geometry.index.count, drawn * 6);
  assert.equal(geometry.attributes.position.count, points);
  // a point past the middle of the west edge, where the border is land all along: the border's own height, a little under
  const west = grid.axis.indexOf(600) * (grid.n + 1) + grid.axis.indexOf(-600);
  assert.equal(geometry.attributes.position.array[west * 3], -1200);
  assert.equal(geometry.attributes.position.array[west * 3 + 1], Math.fround(10 - 0.4));
});

test("the land past a land's edge lies outside it, with its own mesh's texture coordinates and normals from its triangles", () => {
  const material = new THREE.MeshStandardMaterial(),
    mesh = landEdgeMesh(grid, material),
    { geometry } = mesh,
    { position, uv, normal } = geometry.attributes;
  assert.equal(mesh.material, material);
  assert.equal(mesh.matrixAutoUpdate, false, 'it never moves');
  assert.deepEqual(Object.keys(geometry.attributes), ['position', 'uv', 'normal']);
  assert.equal(geometry.index.count, drawn * 6, "no cell of the land's own square is drawn");
  assert.equal(uv.count, points);
  assert.equal(uv.array[2 * points - 2], Math.fround(position.array[3 * points - 3] / LAND_EDGE_GRAIN));
  assert.equal(uv.array[2 * points - 1], Math.fround(position.array[3 * points - 1] / LAND_EDGE_GRAIN));
  const drawnPoints = new Set(geometry.index.array);
  assert.equal(drawnPoints.size, points - (grid.last - grid.first - 1) ** 2, 'every point but those within the land is drawn');
  for (const k of drawnPoints) {
    assert.ok(
      Math.abs(Math.hypot(normal.array[k * 3], normal.array[k * 3 + 1], normal.array[k * 3 + 2]) - 1) < 1e-6,
      `point ${k}: a unit normal`,
    );
    assert.ok(normal.array[k * 3 + 1] > 0, `point ${k}: facing up`);
  }
  assert.equal(
    landEdgeMesh(grid, material, { grain: 3 }).geometry.attributes.uv.array[0],
    Math.fround(position.array[0] / 3),
    'the texture coordinates follow the grain given',
  );
  assert.ok(geometry.boundingSphere, 'its bounds are known before its arrays go');
  uploaded(geometry);
  for (const attribute of [geometry.index, ...Object.values(geometry.attributes)]) {
    assert.equal(attribute.array, null, 'on the card, the array is let go');
    assert.ok(attribute.bytes > 0, 'and what it stood is kept, for the reckoning of memory');
  }
});

test("the sea's sheet covers the whole grid, each point knowing the depth under it where the grid has a height", () => {
  const geometry = landEdgeSea(grid, 0),
    { position, aBank } = geometry.attributes;
  assert.deepEqual(
    Object.keys(geometry.attributes),
    ['position', 'aBank'],
    'level, and with no normal: the open-water material needs neither',
  );
  assert.equal(geometry.index.count, grid.n * grid.n * 6, 'every cell');
  assert.equal(position.count, points);
  let shallow = 0;
  for (let k = 0; k < points; k++) {
    assert.equal(position.array[k * 3 + 1], 0, 'level: the mesh made of it is raised to the sea');
    const depth = Number.isNaN(grid.height[k]) ? DEEP : 0 - grid.height[k];
    assert.deepEqual(Array.from(aBank.array.slice(k * 4, k * 4 + 4)), [Math.fround(depth), 1, FAR, FAR]);
    if (depth > 0 && depth < DEEP) shallow++;
  }
  assert.ok(shallow > 0 && shallow < points / 2, 'a beach past the edge has its shallows, and under the land the water is deep');
  assert.ok(geometry.boundingSphere);
  uploaded(geometry);
  assert.equal(position.array, null);
  assert.equal(aBank.array, null);
});
