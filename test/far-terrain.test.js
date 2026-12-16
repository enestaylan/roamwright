import assert from 'node:assert/strict';
import test from 'node:test';
import { createFarTerrain } from '../geometry/far-terrain.js';
import { groundSkirtGeometry, groundSkirtGeometryAsync, groundSquareArrays, groundSquareGeometry } from '../geometry/ground-square.js';

const ground = Object.freeze([105, 88, 79]);
const grid = {
  centerX: 50,
  centerZ: -30,
  size: 160,
  segments: 80,
  reach: 9000,
  heightAt: () => 4,
  tint: () => ground,
  landscape: { seed: 11, relief: 92, valley: 83, dunes: 11, fracture: 32 },
};

test('a seeded landscape keeps the authored ground and preserves sea and shore', () => {
  const land = createFarTerrain(grid, { ...grid.landscape, cover: (x, z) => (z > 0 ? 0 : 1) });
  for (const [x, z] of [
    [50, -30],
    [130, -100],
    [-30, -110],
    [700, 340],
  ]) {
    assert.equal(land.heightAt(x, z), 4);
    assert.deepEqual(land.tint(x, z, 4), ground);
  }
  const heights = [],
    colours = new Set();
  for (let x = -1200; x < 1200; x += 12) {
    const h = land.heightAt(x, -480);
    heights.push(h);
    colours.add(land.tint(x, -480, h).map(Math.round).join(','));
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > 80);
  assert.ok(colours.size > 80);
  assert.notEqual(land.heightAt(200, -900), createFarTerrain(grid, { ...grid.landscape, seed: 12 }).heightAt(200, -900));
});

test('relief keeps matching rings, normals and bounded vertex counts through the worker and sliced paths', async () => {
  const square = groundSquareGeometry(grid);
  const options = { ...grid, square };
  const mesh = groundSkirtGeometry(options);
  const sliced = await groundSkirtGeometryAsync({ ...options, breathe: async () => {} });
  const { skirt } = groundSquareArrays(grid);
  assert.ok(skirt.position.length / 3 < 65535);
  for (const key of ['normal', 'position', 'color', 'uv']) {
    assert.deepEqual(mesh.attributes[key].array, sliced.attributes[key].array);
    assert.deepEqual(mesh.attributes[key].array, skirt[key]);
  }
  assert.deepEqual(mesh.index.array, skirt.index);
  for (let i = 0; i < 4 * grid.segments; i++) {
    assert.equal(skirt.position[i * 3 + 1], 4);
    assert.equal(skirt.normal[i * 3 + 1], 1);
  }
});

test('clumps sit on triangles and respect instance and distance limits', async () => {
  const { landscapeCover } = await import('../rendering/landscape-cover.js');
  const { SphereGeometry, MeshBasicMaterial, Matrix4 } = await import('three');
  const shape = new SphereGeometry(),
    mat = new MeshBasicMaterial();
  const plane = groundSquareGeometry(grid);
  const options = { centerX: grid.centerX, centerZ: grid.centerZ, count: 32, aspect: 1, radius: 2 };
  const cover = landscapeCover(plane, shape, mat, options);
  assert.equal(cover.count, 32);
  const m = new Matrix4();
  for (let i = 0; i < cover.count; i++) {
    cover.getMatrixAt(i, m);
    assert.ok(m.elements[13] <= 4 && m.elements[13] > 3.45);
  }
  assert.equal(landscapeCover(plane, shape, mat, { ...options, clearance: 190 }), null);
});
