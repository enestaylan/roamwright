import assert from 'node:assert/strict';
import test from 'node:test';
import { MOST_SKY_BODIES, createStarSphere, packSkyBodies } from '../rendering/sky/star-sphere.js';

test('packSkyBodies normalises directions, keeps the cosine of each size and finds the first sun', () => {
  const packed = packSkyBodies([
    { direction: [0, 0, 2], size: 0.1, color: [0.4, 0.5, 0.6] },
    { direction: [3, 4, 0], size: 0.2, color: [2, 1, 0.5], glow: 1 },
  ]);
  assert.equal(packed.count, 2);
  assert.deepEqual(Array.from(packed.where.slice(0, 4)), [0, 0, 1, Math.fround(Math.cos(0.1))]);
  assert.ok(Math.abs(packed.where[4] - 0.6) < 1e-6 && Math.abs(packed.where[5] - 0.8) < 1e-6);
  assert.equal(packed.looks[7], 1);
  assert.deepEqual(packed.sun, [0.6, 0.8, 0]);
});

test('packSkyBodies keeps at most MOST_SKY_BODIES and lights worlds from above with no sun', () => {
  const many = Array.from({ length: MOST_SKY_BODIES + 3 }, () => ({ direction: [1, 0, 0], size: 0.05, color: [1, 1, 1] })),
    packed = packSkyBodies(many);
  assert.equal(packed.count, MOST_SKY_BODIES);
  assert.deepEqual(packed.sun, [0, 1, 0]);
});

test('createStarSphere builds one sphere drawn first, behind everything, and its clock ticks', () => {
  const sky = createStarSphere({ radius: 900, bodies: [{ direction: [0, 1, 0], size: 0.1, color: [1, 1, 1], glow: 1 }] });
  assert.equal(sky.mesh.renderOrder, -10);
  assert.equal(sky.material.depthWrite, false);
  assert.equal(sky.material.uniforms.uCount.value, 1);
  sky.mesh.geometry.computeBoundingSphere();
  assert.ok(Math.abs(sky.mesh.geometry.boundingSphere.radius - 900) < 1e-3);
  sky.update(12.5);
  assert.equal(sky.material.uniforms.uTime.value, 12.5);
  sky.dispose();
});
