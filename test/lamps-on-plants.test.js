// The lamps' light on people told piece by piece and on plants: by night alone, dimmer the higher over the lamp, and nothing of a material's own shader lost.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { putPlantsUnderLamps } from '../rendering/light/lamp-light.js';
import { cityUniforms } from '../rendering/towns/city-material.js';

const shaderOf = () => ({
  uniforms: {},
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader,
});

test('a plant takes the lamps over what its own material does, each kind of lamp its own program', () => {
  const uniforms = cityUniforms(),
    material = new THREE.MeshStandardMaterial();
  let own = 0;
  material.onBeforeCompile = () => own++;
  material.customProgramCacheKey = () => 'leaves';
  assert.equal(putPlantsUnderLamps(material, uniforms, { high: 6 }), material);
  const shader = shaderOf();
  material.onBeforeCompile(shader, null);
  assert.equal(own, 1);
  assert.equal(shader.uniforms.uLampMap, uniforms.uLampMap);
  assert.equal(shader.uniforms.uSpill, uniforms.uSpill);
  assert.match(shader.fragmentShader, /lampSpillAt\(vUnderLamps/);
  assert.match(shader.fragmentShader, /vUnderLamps\.w - 6\.00/);
  assert.match(shader.vertexShader, /vUnderLamps\.w = /);
  assert.match(material.customProgramCacheKey(), /^leaves:/);
  assert.notEqual(
    material.customProgramCacheKey(),
    putPlantsUnderLamps(new THREE.MeshStandardMaterial(), uniforms).customProgramCacheKey(),
  );
});
