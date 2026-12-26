import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { createGroundStream } from '../rendering/effects/ground-stream.js';

const ground = (x, z) => 0.1 * x + 0.02 * z;

function stream(options = {}) {
  const parent = new THREE.Group(),
    step = createGroundStream({
      geometry: new THREE.BoxGeometry(1, 1, 1),
      material: new THREE.MeshBasicMaterial(),
      parent,
      ground,
      random: mulberry32(3),
      x: 20,
      z: -50,
      width: 40,
      count: 30,
      start: 10,
      end: 40,
      ...options,
    });
  return { step, mesh: parent.children[0] };
}

const at = (mesh, i) => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
};

test('a stream is hidden before its time and after it', () => {
  const { step, mesh } = stream();
  assert.equal(mesh.visible, false);
  for (const [t, shown] of [
    [9, false],
    [10, false],
    [18, true],
    [40, false],
  ]) {
    step(t);
    assert.equal(mesh.visible, shown, `at ${t} s`);
  }
});

test('its runners set out one after another, keep to the ground and end their way', () => {
  const { step, mesh } = stream();
  step(10.8);
  const first = mesh.count;
  step(17);
  assert.ok(first > 0 && first < mesh.count && mesh.count === 30, `${first}, then ${mesh.count}`);
  for (let i = 0; i < mesh.count; i++) {
    const { x, y, z } = at(mesh, i);
    assert.ok(x > -2 && x < 42 && z > -50, 'on its way along +z, from its own line');
    assert.ok(Math.abs(y - ground(x, z) - 0.29) <= 0.171, 'a hand over the ground');
  }
  step(39.9);
  assert.equal(mesh.count, 0, 'all have run their way');
});

test('a longer way and a slower pace keep it running', () => {
  const { step, mesh } = stream({ way: 400, speed: [5, 0], size: [2, 0] });
  step(39.9);
  assert.equal(mesh.count, 30);
  const scale = new THREE.Vector3().setFromMatrixScale(new THREE.Matrix4().fromArray(mesh.instanceMatrix.array));
  assert.ok(Math.abs(scale.x - 2) < 1e-6);
});

test('without a material of its own it is drawn in its vertex colours, and thinned where it is told', () => {
  const plain = stream({ material: undefined }).mesh.material,
    thin = stream({ material: undefined, opacity: 0.4 }).mesh.material;
  assert.deepEqual([plain.vertexColors, plain.transparent, plain.depthWrite], [true, false, true]);
  assert.deepEqual([thin.transparent, thin.opacity, thin.depthWrite], [true, 0.4, false]);
});
