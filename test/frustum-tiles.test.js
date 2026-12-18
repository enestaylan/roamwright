import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { tileTriangles } from '../geometry/triangle-tiles.js';
import { tileGeometry, tiledMesh } from '../rendering/frustum-tiles.js';

// A square grid of `n` cells a side, `size` metres across, finer towards one side as a land's edge grid is.
function grid(n, size) {
  const position = new Float32Array((n + 1) * (n + 1) * 3),
    index = new Uint32Array(n * n * 6);
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) position.set([size * (i / n) ** 2, Math.sin(i + j), size * (j / n)], (j * (n + 1) + i) * 3);
  let k = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      index.set([a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2], k);
      k += 6;
    }
  return { position, index };
}
const triangleKeys = (index, start = 0, count = index.length) => {
  const keys = [];
  for (let k = start; k < start + count; k += 3) keys.push(`${index[k]},${index[k + 1]},${index[k + 2]}`);
  return keys.sort();
};

test('tiles hold every triangle once, in order of corners, each tile no larger than asked and boxed round its vertices', () => {
  const { position, index } = grid(60, 1000),
    { index: tiled, tiles } = tileTriangles(index, position, { maxTriangles: 500 });
  assert.equal(tiled.constructor, Uint32Array);
  assert.deepEqual(triangleKeys(tiled), triangleKeys(index), 'the same triangles, each wound as before');
  assert.ok(tiles.length >= 7200 / 500 && tiles.length <= 32, `${tiles.length} tiles`);
  let next = 0;
  for (const tile of tiles) {
    assert.equal(tile.start, next, 'the tiles run on one after another');
    next += tile.count;
    assert.ok(tile.count / 3 <= 500 && tile.count / 3 >= 200, `balanced: ${tile.count / 3} triangles`);
    for (let k = tile.start; k < tile.start + tile.count; k++)
      for (let axis = 0; axis < 3; axis++) {
        const value = position[tiled[k] * 3 + axis];
        assert.ok(value >= tile.min[axis] && value <= tile.max[axis]);
      }
    assert.ok(tile.max[0] - tile.min[0] < 1000 && tile.max[2] - tile.min[2] < 1000, 'no tile spans the mesh');
  }
  assert.equal(next, index.length);
});

test('a draw range is tiled alone, and a small mesh stays one tile', () => {
  const { position, index } = grid(10, 100),
    { index: tiled, tiles } = tileTriangles(index, position, { maxTriangles: 30, start: 60, count: 120 });
  assert.equal(tiled.length, 120);
  assert.deepEqual(triangleKeys(tiled), triangleKeys(index, 60, 120));
  assert.ok(tiles.every(tile => tile.count <= 90));
  assert.equal(tileTriangles(index, position).tiles.length, 1);
});

test("tile geometries share the source's attributes and one index, each drawing its own range inside its own bounds", () => {
  const { position, index } = grid(40, 400),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const release = () => {};
  geometry.index.onUpload(release);
  const parts = tileGeometry(geometry, { maxTriangles: 400 });
  assert.ok(parts.length > 4);
  let drawn = 0;
  for (const part of parts) {
    assert.equal(part.attributes.position, geometry.attributes.position, 'the same vertex buffer');
    assert.equal(part.attributes.uv, geometry.attributes.uv);
    assert.equal(part.index, parts[0].index, 'one index for all the tiles');
    assert.equal(part.index.onUploadCallback, release, 'let go on upload as the source index would be');
    drawn += part.drawRange.count;
    const box = new THREE.Box3();
    for (let k = part.drawRange.start; k < part.drawRange.start + part.drawRange.count; k++)
      box.expandByPoint(new THREE.Vector3().fromArray(position, part.index.array[k] * 3));
    assert.ok(part.boundingBox.equals(box), 'boxed round its own triangles');
    for (const corner of [box.min, box.max]) assert.ok(part.boundingSphere.distanceToPoint(corner) < 1e-6, 'and the sphere round the box');
  }
  assert.equal(drawn, index.length);
  const one = new THREE.BufferGeometry();
  one.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  assert.deepEqual(tileGeometry(one), [one], 'an unindexed geometry comes back as it was');
});

test('a tiled mesh is a group of still meshes in the one material, and a view takes in only the tiles before it', () => {
  const { position, index } = grid(40, 400),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const material = new THREE.MeshBasicMaterial(),
    seen = [],
    group = tiledMesh(geometry, material, { maxTriangles: 200, each: mesh => seen.push(mesh) });
  assert.deepEqual(group.children, seen);
  assert.ok(group.children.every(mesh => mesh.material === material && !mesh.matrixAutoUpdate));
  // a camera looking down at one corner sees a few tiles, not all
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
  camera.position.set(380, 30, 380);
  camera.lookAt(395, 0, 395);
  camera.updateMatrixWorld();
  group.updateMatrixWorld(true);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    ),
    inView = group.children.filter(mesh => frustum.intersectsObject(mesh));
  assert.ok(inView.length > 0 && inView.length < group.children.length / 2, `${inView.length} of ${group.children.length}`);
});
