import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { mergeDrawnMeshes } from '../rendering/measure/drawn-mesh-merge.js';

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

test('a padded colour on the card is read back four bytes to a vertex and merged as a padded colour', () => {
  const { renderer } = gpuFixture(),
    gl = renderer.getContext(),
    material = new THREE.MeshBasicMaterial({ vertexColors: true }),
    bytes = new Uint8Array([10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255, 100, 110, 120, 255]),
    buffer = {};
  gl.UNSIGNED_BYTE = 5121;
  gl.getBufferSubData = (target, offset, destination) => destination.set(bytes); // the colour is the only buffer read back
  // the batch's view of a padded colour: four bytes stored to a vertex, three drawn (piece-batch-pack.js, batchAttribute)
  const view = new THREE.InterleavedBufferAttribute(undefined, 3, 0, true);
  view.data = new THREE.GLBufferAttribute(buffer, gl.UNSIGNED_BYTE, 4, 1, 4);
  const cpu = new THREE.BufferGeometry();
  cpu.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  cpu.setAttribute('color', view);
  cpu.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new THREE.Mesh(cpu, material),
    other = new THREE.Mesh(cpu, material),
    parent = new THREE.Group();
  parent.add(mesh, other);
  parent.updateMatrixWorld(true);
  const groups = mergeDrawnMeshes({
    renderer,
    meshes: [mesh, other],
    snapshots: new Map([
      [mesh, [[3, 3]]],
      [other, [[0, 3]]],
    ]),
    parent,
  });
  assert.equal(groups.length, 1);
  const colour = groups[0].mesh.geometry.getAttribute('color');
  assert.equal(colour.itemSize, 3);
  assert.equal(colour.data.stride, 4);
  assert.deepEqual(
    [...colour.data.array],
    [10, 20, 30, 255, 70, 80, 90, 255, 100, 110, 120, 255, 10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255],
  );
});
