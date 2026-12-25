import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import {
  frustumGroupsForTrial,
  frustumRanges,
  geometryParts,
  geometryWithParts,
  simplifyForScreen,
} from '../rendering/measure/density-geometry.js';

function heldCamera() {
  const camera = new THREE.PerspectiveCamera(90, 1, 1, 100);
  camera.updateMatrixWorld();
  return camera;
}

test('frustum ranges keep visible and crossing triangles and remove only wholly outside ones', () => {
  const position = new Float32Array([
    -1, -1, -5, 1, -1, -5, 0, 1, -5, -1, -1, 5, 1, -1, 5, 0, 1, 5, -1, -1, -5, 1, -1, 0, 0, 1, -5, 100, -1, -5, 101, -1, -5, 100, 1, -5, -1,
    -1, 0, 1, -1, 0, 0, 1, 0,
  ]);
  const camera = heldCamera(),
    frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    ),
    result = frustumRanges({ position, index: null, ranges: [[0, 15]], matrix: new THREE.Matrix4(), frustum });
  assert.equal(result.sourceTriangles, 5);
  assert.equal(result.triangles, 2);
  assert.deepEqual(result.ranges, [
    [0, 3],
    [6, 3],
  ]);
});

test('screen simplification derives a one-pixel budget at the actual camera depth', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, -10, 0.01, 0, -10, 0, 1, -10, 0, 0, -10, 0, 1, -10, 1, 0, -10], 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Array(18).fill(0).map((_, at) => (at % 3 === 2 ? 1 : 0)),
      3,
    ),
  );
  const result = simplifyForScreen({ geometry, scene: new THREE.Scene(), camera: heldCamera(), height: 100 });
  assert.equal(result.sourceTriangles, 2);
  assert.equal(result.triangles, 1);
  assert.equal(result.geometry.getAttribute('normal').itemSize, 3);
  assert.ok(result.geometry.boundingSphere);
});

test('multi-material frustum copies rejoin their surviving groups with the original material indices', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, -1, -5, 1, -1, -5, 0, 1, -5, -2, -1, -6, -1, -1, -6, -2, 1, -6, -1, -1, 5, 1, -1, 5, 0, 1, 5], 3),
  );
  geometry.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  geometry.addGroup(0, 3, 0);
  geometry.addGroup(3, 3, 1);
  geometry.addGroup(6, 3, 2);
  const mesh = new THREE.Mesh(geometry, [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]),
    scene = new THREE.Scene();
  scene.add(mesh);
  scene.updateMatrixWorld(true);
  const result = frustumGroupsForTrial({
    renderer: { getContext: () => ({}) },
    mesh,
    scene,
    camera: heldCamera(),
    cache: new Map(),
    relative: new THREE.Matrix4(),
  });
  assert.equal(result.sourceTriangles, 3);
  assert.equal(result.triangles, 2);
  assert.equal(result.geometry.index.count, 6);
  assert.deepEqual(
    result.geometry.groups.map(group => [group.start, group.count, group.materialIndex]),
    [
      [0, 3, 0],
      [3, 3, 1],
    ],
  );
  assert.deepEqual(
    geometry.groups.map(group => [group.start, group.count, group.materialIndex]),
    [
      [0, 3, 0],
      [3, 3, 1],
      [6, 3, 2],
    ],
  );
  result.geometry.dispose();
});

test('simplified geometry preserves attribute normalization and typed-array ownership', () => {
  const source = new THREE.BufferGeometry(),
    parts = {
      position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      color: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]),
      index: new Uint16Array([0, 1, 2]),
    };
  source.setAttribute('position', new THREE.BufferAttribute(parts.position, 3));
  source.setAttribute('color', new THREE.BufferAttribute(parts.color, 4, true));
  const geometry = geometryWithParts(source, parts);
  assert.equal(geometry.getAttribute('color').itemSize, 4);
  assert.equal(geometry.getAttribute('color').normalized, true);
  assert.equal(geometry.getAttribute('color').array, parts.color);
  assert.deepEqual(geometryParts(geometry), parts);
});
