import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { landEdgeArrays, landEdgeGrid } from '../geometry/land/land-edge.js';
import { DEEP, FAR } from '../geometry/land/stream.js';
import { LAND_EDGE_GRAIN, landEdgeGeometry, landEdgeMesh, landEdgeSea } from '../rendering/land/land-edge-meshes.js';

// A square land 1200 m across at the origin: land 10 m up west of X = 100, falling to a sea floor 6 m down east of it.
const sheet = { x0: -600, z0: -600, size: 1200, spacing: 12 },
  heightAt = x => (x < 100 ? 10 : x < 160 ? 10 - ((x - 100) / 60) * 16 : -6),
  grid = landEdgeGrid({ sheet, groundAt: heightAt, sea: 0 }),
  triangles = squares => squares.reduce((sum, k) => sum + grid.begins[k + 1] - grid.begins[k] - 2, 0),
  squares = [...grid.within.keys()],
  drawn = triangles(squares.filter(k => !grid.within[k])), // a square is drawn unless it lies in the land's own
  points = grid.height.length;

// What the card does after an upload: each array is let go.
function uploaded(geometry) {
  geometry.index.onUploadCallback.call(geometry.index);
  for (const attribute of Object.values(geometry.attributes)) attribute.onUploadCallback.call(attribute);
  return geometry;
}

test('a geometry over a land-edge grid holds every point at its height and the triangles of each drawn square', () => {
  const geometry = landEdgeGeometry(grid, k => grid.height[k] || 0, false),
    arrays = landEdgeArrays(grid, k => grid.height[k] || 0, false);
  assert.deepEqual(Object.keys(geometry.attributes), ['position']);
  assert.deepEqual(geometry.attributes.position.array, arrays.position);
  assert.deepEqual(Array.from(geometry.index.array), arrays.index);
  assert.equal(geometry.index.count, drawn * 3);
  assert.equal(geometry.attributes.position.count, points);
  // a point past the west edge, where the border is land all along: the border's own height
  const west = grid.points.findIndex((v, k) => k % 2 === 0 && v === -1200) / 2;
  assert.equal(geometry.attributes.position.array[west * 3 + 1], Math.fround(10));
});

test("the land past a land's edge lies outside it, with its own mesh's texture coordinates and normals from its triangles", () => {
  const material = new THREE.MeshStandardMaterial(),
    mesh = landEdgeMesh(grid, material),
    { geometry } = mesh,
    { position, uv, normal } = geometry.attributes;
  assert.equal(mesh.material, material);
  assert.equal(mesh.matrixAutoUpdate, false, 'it never moves');
  assert.deepEqual(Object.keys(geometry.attributes), ['position', 'uv', 'normal']);
  const along = new Set(grid.border);
  assert.equal(
    geometry.index.count,
    (drawn + grid.border.length) * 3,
    "no square of the land's own square is drawn, but a curtain along it",
  );
  assert.equal(uv.count, points + along.size);
  assert.equal(uv.array[2 * points - 2], Math.fround(position.array[3 * points - 3] / LAND_EDGE_GRAIN));
  assert.equal(uv.array[2 * points - 1], Math.fround(position.array[3 * points - 1] / LAND_EDGE_GRAIN));
  for (let k = points; k < position.count; k++) assert.ok(position.array[3 * k + 1] < 10, 'the curtain hangs under the border');
  const drawnPoints = new Set(geometry.index.array);
  assert.equal(
    drawnPoints.size,
    grid.height.filter(h => !Number.isNaN(h)).length + along.size,
    'every point but those within the land is drawn',
  );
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
  assert.equal(geometry.index.count, triangles(squares) * 3, 'every square');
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
