import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { mergeDrawnMeshes } from '../rendering/drawn-mesh-merge.js';

function gpuFixture() {
  const stores = new Map(),
    gl = {
      FLOAT: 5126,
      UNSIGNED_INT: 5125,
      COPY_READ_BUFFER: 35000,
      COPY_READ_BUFFER_BINDING: 35001,
      getParameter: () => null,
      bindBuffer() {},
      getBufferSubData(target, offset, destination) {
        destination.set(stores.get(this.bound));
      },
    },
    originalBind = gl.bindBuffer;
  gl.bindBuffer = function (target, buffer) {
    this.bound = buffer;
    originalBind.call(this, target, buffer);
  };
  function attribute(values, itemSize, type = gl.FLOAT) {
    const buffer = {};
    stores.set(buffer, values);
    return new THREE.GLBufferAttribute(buffer, type, itemSize, values.BYTES_PER_ELEMENT, values.length / itemSize);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  geometry.setIndex(attribute(new Uint32Array([0, 1, 2, 0, 2, 3]), 1, gl.UNSIGNED_INT));
  return { gl, geometry, renderer: { getContext: () => gl } };
}

function cpuTriangle() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([5, 0, 0, 6, 0, 0, 5, 1, 0], 3));
  geometry.setIndex([0, 1, 2]);
  return geometry;
}

test('a GPU snapshot keeps only drawn ranges and preserves their bytes and indices', () => {
  const { renderer, geometry } = gpuFixture(),
    material = new THREE.MeshBasicMaterial(),
    gpu = new THREE.Mesh(geometry, material),
    cpu = new THREE.Mesh(cpuTriangle(), material),
    parent = new THREE.Group(),
    snapshots = new Map([
      [gpu, [[3, 3]]],
      [cpu, [[0, Infinity]]],
    ]);
  parent.add(gpu, cpu);
  parent.updateMatrixWorld(true);
  const groups = mergeDrawnMeshes({ renderer, meshes: [gpu, cpu], snapshots, parent });
  assert.equal(groups.length, 1);
  const [group] = groups;
  assert.equal(group.sourceTriangles, 2);
  assert.equal(group.mergedTriangles, 2);
  assert.equal(group.mesh.castShadow, false);
  assert.deepEqual([...group.mesh.geometry.getAttribute('position').array], [0, 0, 0, 1, 1, 0, 0, 1, 0, 5, 0, 0, 6, 0, 0, 5, 1, 0]);
  assert.deepEqual([...group.mesh.geometry.index.array], [0, 1, 2, 3, 4, 5]);
});

test('transparent or unordered content and singleton groups are not merged', () => {
  const { renderer, geometry } = gpuFixture(),
    transparent = new THREE.MeshBasicMaterial({ transparent: true }),
    first = new THREE.Mesh(geometry, transparent),
    second = new THREE.Mesh(cpuTriangle(), transparent),
    singletonMaterial = new THREE.MeshBasicMaterial(),
    singleton = new THREE.Mesh(cpuTriangle(), singletonMaterial),
    parent = new THREE.Group(),
    snapshots = new Map([
      [first, [[0, 6]]],
      [second, [[0, 3]]],
      [singleton, [[0, 3]]],
    ]);
  parent.add(first, second, singleton);
  parent.updateMatrixWorld(true);
  assert.deepEqual(mergeDrawnMeshes({ renderer, meshes: [first, second, singleton], snapshots, parent }), []);
});
