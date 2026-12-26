import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SEA_PLUME_PARS, setSeaPlume } from '../rendering/water/sea-plume.js';
import { seaParameters } from '../rendering/water/sea-shaders.js';
import { createWakes } from '../rendering/water/wakes.js';
import { createWaterMaterials } from '../rendering/water/water-material.js';
import { landWater } from '../rendering/water/water-variants.js';

const PLUME = { mouth: { x: 2, z: -4 }, direction: [0, 2], length: 20, halfWidths: [2, 8], color: [0.2, 0.1, 0.04], strength: 0.9 };

test('an outflow is set on the sea of one land, and a sea without one has none', () => {
  const uniforms = () => ({
      uPlumeColor: { value: new THREE.Color() },
      uPlumeAt: { value: new THREE.Vector4() },
      uPlumeSize: { value: new THREE.Vector4(0, 0, 0, 0) },
    }),
    sea = { uniforms: uniforms() },
    still = { uniforms: uniforms() };
  setSeaPlume(sea, PLUME);
  assert.deepEqual(sea.uniforms.uPlumeColor.value.toArray(), PLUME.color);
  assert.deepEqual(sea.uniforms.uPlumeAt.value.toArray(), [2, -4, 0, 1]);
  assert.deepEqual(sea.uniforms.uPlumeSize.value.toArray(), [20, 2, 8, 0.9]);
  setSeaPlume(still, { ...PLUME, length: 0 });
  assert.equal(still.uniforms.uPlumeSize.value.w, 0);
});

test('the silt comes from the place alone, so water raised round a hull carries what the sheet under it does', () => {
  const seaPars = seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1.5, moleWidth: 6 }),
    rect = new THREE.Vector4(),
    { waterMat } = createWaterMaterials({ depthRect: rect, level: 0, seaParameters: seaPars, wakes: createWakes({ slots: 2 }) }),
    { open } = landWater(waterMat, new THREE.Texture(), rect, 0, {}),
    shader = open.fragmentShader,
    silt = shader.slice(shader.indexOf('vec3 plume = seaPlume()'), shader.indexOf('uPlumeColor * uLum'));
  assert.ok(silt.length > 0);
  assert.equal(open.uniforms.uPlumeSize.value.w, 0, 'none until one is set');
  assert.doesNotMatch(silt + SEA_PLUME_PARS, /vBank|aBank|vFlow|vHull/, 'nothing a mesh of its own could lack');
});
