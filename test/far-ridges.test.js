import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { layRidges, spaceRidges } from '../rendering/far-ridges.js';

const own = { strength: 0.5, seed: 3, scale: 0.8, mist: 0.4, tint: [0.1, 0.2, 0.3] },
  fallback = { strength: 0.56, seed: 41.2, scale: 0.78, mist: 0.52, tint: [0.08, 0.085, 0.095] };

test('a space shows its own ridges, the default round an open space without, and none when enclosed', () => {
  assert.equal(spaceRidges({ flyable: true, env: { ridges: own } }, false, fallback), own);
  assert.equal(spaceRidges({ flyable: true, env: null }, false, fallback), undefined, 'a land without ridges of its own has none');
  assert.equal(spaceRidges({ flyable: false, env: null }, false, fallback), fallback);
  assert.equal(spaceRidges({ flyable: false, env: { ridges: own } }, true, fallback), null);
});

test('the ridge uniforms follow the viewer, strengthen under a long scene lens, and clear without ridges', () => {
  const uniforms = {
    uRidges: { value: new THREE.Vector4() },
    uRidgeTint: { value: new THREE.Color() },
    uViewerXZ: { value: new THREE.Vector2() },
  };
  const camera = new THREE.PerspectiveCamera(56);
  camera.position.set(600, 10, -1200);
  layRidges(uniforms, own, camera, false);
  assert.deepEqual(uniforms.uRidges.value.toArray(), [0.5, 3, 0.8, 0.4]);
  assert.deepEqual(uniforms.uRidgeTint.value.toArray(), [0.1, 0.2, 0.3]);
  assert.deepEqual(uniforms.uViewerXZ.value.toArray(), [0.1, -0.2]);
  camera.fov = 24;
  layRidges(uniforms, own, camera, true);
  assert.ok(Math.abs(uniforms.uRidges.value.x - 0.5 * 1.16) < 1e-9);
  layRidges(uniforms, null, camera, true);
  assert.deepEqual(uniforms.uRidges.value.toArray(), [0, 0, 1, 0]);
});
