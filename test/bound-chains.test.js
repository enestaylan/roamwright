import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createBoundChains } from '../rendering/props/bound-chains.js';

const bonds = [
  { hold: [0, 5, 0], through: [0, 0, -4], reach: 8, name: 'One' },
  { hold: [2, 5, 0], reach: 4 },
];
const placeOf = (mesh, i) => {
  const at = new THREE.Matrix4();
  mesh.getMatrixAt(i, at);
  return new THREE.Vector3().setFromMatrixPosition(at);
};

test('a chain runs from its hold to its captive, sags, and keeps off the ground', () => {
  const parent = new THREE.Group(),
    chains = createBoundChains({ parent, material: new THREE.MeshBasicMaterial(), bonds }),
    [mesh] = chains.meshes;
  assert.equal(parent.children.length, 2);
  const behind = mesh.count;
  assert.ok(behind > 10, 'what runs on behind its hold is there from the first');
  chains.bind(0, 4, 1.5, 3);
  assert.equal(mesh.count, mesh.instanceMatrix.count);
  assert.ok(placeOf(mesh, behind).distanceTo(new THREE.Vector3(0, 5, 0)) < 0.4);
  assert.ok(placeOf(mesh, mesh.count - 2).distanceTo(new THREE.Vector3(4, 1.5, 3)) < 0.4);
  const middle = placeOf(mesh, behind + Math.floor((mesh.count - behind) / 2));
  assert.ok(middle.y < 3.25 - 0.8 && middle.y > 0.25, `its middle hangs at ${middle.y}`);
});

test('it is laid anew only when its captive has moved, and let go when there is none', () => {
  const chains = createBoundChains({ parent: new THREE.Group(), material: new THREE.MeshBasicMaterial(), bonds }),
    [, mesh] = chains.meshes,
    { instanceMatrix } = mesh;
  assert.equal(mesh.count, 0);
  chains.bind(1, 3, 1, 1);
  const first = instanceMatrix.version;
  chains.bind(1, 3.001, 1, 1);
  assert.equal(instanceMatrix.version, first);
  chains.bind(1, 3.2, 1, 1);
  assert.equal(instanceMatrix.version, first + 1);
  chains.free(1);
  assert.equal(mesh.count, 0);
  chains.bind(1, 3.2, 1, 1);
  assert.equal(instanceMatrix.version, first + 2);
});
