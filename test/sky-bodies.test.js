import assert from 'node:assert/strict';
import test from 'node:test';
import { createSkyBodies } from '../rendering/sky/sky-bodies.js';

test('createSkyBodies packs its suns and worlds, lays them at the far plane after the sky, and takes new ones in place', () => {
  const sky = createSkyBodies({
    bodies: [
      { direction: [0, 1, 0], size: 0.05, color: [1, 1, 1.4], glow: 1 },
      { direction: [1, 0.2, 0], size: 0.08, color: [0.6, 0.3, 0.5] },
    ],
  });
  const u = sky.material.uniforms;
  assert.equal(u.uCount.value, 2);
  assert.deepEqual(u.uSun.value.toArray(), [0, 1, 0]);
  assert.equal(sky.material.depthWrite, false);
  assert.equal(sky.material.transparent, true);
  assert.match(sky.material.vertexShader, /xyww/);
  sky.setBodies([{ direction: [0, 0, -2], size: 0.1, color: [1, 0.8, 0.5], glow: 1 }]);
  assert.equal(u.uCount.value, 1);
  assert.ok(Math.abs(u.uWhere.value[0].z + 1) < 1e-6 && Math.abs(u.uWhere.value[0].w - Math.cos(0.1)) < 1e-6);
  assert.deepEqual(u.uSun.value.toArray(), [0, 0, -1]);
  sky.setVeil(0.25);
  assert.equal(u.uVeil.value, 0.25);
  sky.dispose();
});
