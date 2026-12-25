import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { horizonDip, layRidges, spaceRidges } from '../rendering/sky/far-ridges.js';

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

test('the seen horizon sinks as the eye rises over the land round it, and not for a hill, a high plain or a walled space', () => {
  const land = { flyable: true, waterLevel: 5, ground: () => 0 },
    dip = (space, y) => horizonDip(space, { x: 0, y, z: 0 }, 7000);
  assert.ok(dip(land, 6.7) < 0.001);
  assert.ok(dip(land, 905) > 0.12 && dip(land, 905) < 0.15);
  assert.ok(dip(land, 265) < dip(land, 905));
  assert.equal(dip(land, 2), 0, 'under the sea level');
  assert.ok(dip({ ...land, ground: () => 300 }, 302) < 0.001, 'a high plain');
  const hill = { ...land, ground: (x, z) => (Math.hypot(x, z) < 400 ? 200 : 0) };
  assert.equal(dip(hill, 505), dip(land, 505), 'a hill under the eye');
  assert.equal(dip({ ...land, rim: 900 }, 505), 0);
  assert.equal(dip({ ...land, flyable: false }, 505), 0);
  assert.equal(dip({ ...land, ground: () => NaN }, 505), 0, 'no ground known');
});
