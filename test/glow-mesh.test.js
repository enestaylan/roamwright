import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { glowMesh } from '../rendering/light/glow-mesh.js';

test('unlit cores take their shape, colour and brightness, and share equal materials', () => {
  const parent = new THREE.Group();
  const shape = new THREE.SphereGeometry(1, 8, 6);
  for (const [hex, boost] of [
    [0xffb860, 1.15],
    [0xffb24a, 1.5],
    [0x2a6f78, 0.6],
    [0x58ffb0, 3.2],
  ]) {
    const mesh = glowMesh(shape, hex, boost, parent);
    assert.equal(mesh.parent, parent);
    assert.equal(mesh.geometry, shape);
    const expected = new THREE.Color(hex).multiplyScalar(boost);
    assert.deepEqual(mesh.material.color.toArray(), expected.toArray());
    assert.equal(mesh.material.type, 'MeshBasicMaterial');
    assert.equal(mesh.material.opacity, 1);
    assert.equal(mesh.material.blending, THREE.NormalBlending);
    assert.equal(mesh.material.depthWrite, true);
    assert.equal(glowMesh(shape, hex, boost).material, mesh.material);
  }
  assert.equal(parent.children.length, 4);
});

test('a caller changing a core’s material can keep it out of the shared palette', () => {
  const shape = new THREE.SphereGeometry(1, 8, 6);
  const independent = glowMesh(shape, 0xffb860, 1.15, null, false);
  const shared = glowMesh(shape, 0xffb860, 1.15);
  assert.notEqual(independent.material, shared.material);
});
