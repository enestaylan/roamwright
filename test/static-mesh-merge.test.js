import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { paddedColour, releaseArray, releaseRetainedArrays, retainUploadedArrays } from '../geometry/meshes/geometry-view.js';
import { joinGeometries } from '../geometry/meshes/joined-geometry.js';
import { mergeStaticMeshes } from '../rendering/measure/static-mesh-merge.js';

function triangle(x = 0) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([x, 0, 0, x + 1, 0, 0, x, 1, 0], 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geometry.setAttribute('color', new THREE.Uint8BufferAttribute([255, 0, 0, 0, 255, 0, 0, 0, 255], 3, true));
  geometry.setIndex([0, 1, 2]);
  return geometry;
}

function placed(geometry, material, parent, x = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.x = x;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

test('exact-material static peers merge in parent coordinates without changing their sources', () => {
  const parent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    first = placed(triangle(), material, parent),
    second = placed(triangle(), material, parent, 5),
    firstBytes = first.geometry.getAttribute('position').array.slice();
  parent.position.x = 10;
  parent.updateMatrixWorld(true);
  const groups = mergeStaticMeshes([first, second]);
  assert.equal(groups.length, 1);
  const [{ mesh, sources, sourceTriangles, mergedTriangles }] = groups;
  assert.deepEqual(sources, [first, second]);
  assert.equal(sourceTriangles, 2);
  assert.equal(mergedTriangles, 2);
  assert.equal(mesh.material, material);
  assert.equal(mesh.castShadow && mesh.receiveShadow, true);
  assert.equal(mesh.matrixAutoUpdate, false);
  assert.deepEqual([...mesh.geometry.getAttribute('position').array], [0, 0, 0, 1, 0, 0, 0, 1, 0, 5, 0, 0, 6, 0, 0, 5, 1, 0]);
  assert.deepEqual([...mesh.geometry.index.array], [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(first.geometry.getAttribute('position').array, firstBytes);
  assert.equal(mesh.geometry.getAttribute('color').array instanceof Uint8Array, true);
  assert.equal(mesh.geometry.getAttribute('color').normalized, true);
  mesh.geometry.computeBoundingBox();
  assert.equal(mesh.geometry.boundingBox.min.x, 0);
  assert.equal(mesh.geometry.boundingBox.max.x, 6);
});

test('different materials, parents or draw state never become one draw', () => {
  const parent = new THREE.Group(),
    otherParent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    first = placed(triangle(), material, parent),
    differentMaterial = placed(triangle(), new THREE.MeshBasicMaterial(), parent),
    differentParent = placed(triangle(), material, otherParent),
    differentShadow = placed(triangle(), material, parent);
  differentShadow.castShadow = false;
  parent.updateMatrixWorld(true);
  otherParent.updateMatrixWorld(true);
  assert.deepEqual(mergeStaticMeshes([first, differentMaterial, differentParent, differentShadow]), []);
});

test('a supplied destination merges across parents by preserving world positions', () => {
  const firstParent = new THREE.Group(),
    secondParent = new THREE.Group(),
    destination = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    first = placed(triangle(), material, firstParent),
    second = placed(triangle(), material, secondParent);
  firstParent.position.x = 10;
  secondParent.position.x = -4;
  destination.position.x = 100;
  firstParent.updateMatrixWorld(true);
  secondParent.updateMatrixWorld(true);
  destination.updateMatrixWorld(true);
  const [group] = mergeStaticMeshes([first, second], { parent: destination });
  assert.equal(group.sources.length, 2);
  assert.equal(group.mesh.geometry.getAttribute('position').array[0], -90);
  assert.equal(group.mesh.geometry.getAttribute('position').array[9], -104);
});

test('the merged index widens only when the combined vertices need it', () => {
  function largeGeometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40000 * 3), 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
    return geometry;
  }
  const parent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    first = placed(largeGeometry(), material, parent),
    second = placed(largeGeometry(), material, parent);
  parent.updateMatrixWorld(true);
  const [group] = mergeStaticMeshes([first, second]);
  assert.equal(group.mesh.geometry.index.array instanceof Uint32Array, true);
  assert.deepEqual([...group.mesh.geometry.index.array], [0, 1, 2, 40000, 40001, 40002]);
});

test('released source arrays stay out, and opt-in retention releases every source afterwards', () => {
  const parent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    first = placed(triangle(), material, parent),
    second = placed(triangle(), material, parent);
  first.geometry.index.array = null;
  parent.updateMatrixWorld(true);
  assert.deepEqual(mergeStaticMeshes([first, second]), []);

  const attribute = new THREE.BufferAttribute(new Float32Array([1, 2, 3]), 3).onUpload(releaseArray);
  retainUploadedArrays();
  attribute.onUploadCallback();
  assert.equal(attribute.bytes, 12);
  assert.deepEqual([...attribute.array], [1, 2, 3]);
  releaseRetainedArrays();
  assert.equal(attribute.array, null);
  const ordinary = new THREE.BufferAttribute(new Float32Array([4]), 1).onUpload(releaseArray);
  ordinary.onUploadCallback();
  assert.equal(ordinary.array, null);
});

test('partial ranges, custom hooks, children, groups and non-static mesh kinds stay out', () => {
  const parent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    eligible = placed(triangle(), material, parent),
    partial = placed(triangle(), material, parent),
    hooked = placed(triangle(), material, parent),
    withChild = placed(triangle(), material, parent),
    grouped = placed(triangle(), [material], parent),
    skinned = new THREE.SkinnedMesh(triangle(), material);
  partial.geometry.setDrawRange(0, 1);
  hooked.onBeforeRender = () => {};
  withChild.add(new THREE.Object3D());
  parent.add(grouped, skinned);
  parent.updateMatrixWorld(true);
  assert.deepEqual(mergeStaticMeshes([eligible, partial, hooked, withChild, grouped, skinned]), []);
});

test('padded colours merge as padded colours: four bytes to a vertex kept, three drawn', () => {
  const parent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial({ vertexColors: true }),
    padded = (x, shade) => {
      const geometry = triangle(x);
      geometry.setAttribute('color', paddedColour(new Uint8Array([shade, 0, 0, 255, 0, shade, 0, 255, 0, 0, shade, 255])));
      return geometry;
    },
    plain = placed(triangle(20), material, parent),
    first = placed(padded(0, 200), material, parent),
    second = placed(padded(5, 100), material, parent, 5);
  parent.updateMatrixWorld(true);
  const groups = mergeStaticMeshes([first, second, plain]);
  // a padded colour and a three-byte one are laid out apart, so they never merge into one buffer
  assert.equal(groups.length, 1);
  const colour = groups[0].mesh.geometry.getAttribute('color');
  assert.equal(colour.itemSize, 3);
  assert.equal(colour.data.stride, 4);
  assert.deepEqual(
    [...colour.data.array],
    [200, 0, 0, 255, 0, 200, 0, 255, 0, 0, 200, 255, 100, 0, 0, 255, 0, 100, 0, 255, 0, 0, 100, 255],
  );
});

test('several geometries are joined into one, their corners and their index after one another', () => {
  const post = new THREE.BoxGeometry(0.2, 2, 0.2),
    gate = joinGeometries([post, post.clone().translate(1.6, 0, 0)]),
    one = post.getAttribute('position').count;
  assert.deepEqual([gate.getAttribute('position').count, gate.index.count], [2 * one, 2 * post.index.count]);
  assert.equal(gate.index.array[post.index.count], post.index.array[0] + one);
});
