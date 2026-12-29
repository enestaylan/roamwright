// The trees or walls round a courtyard take away some of the sky mirrored in the water.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createBasinWaterMaterial } from '../rendering/water/basin-water.js';

test('a sheltered pool dims the reflected sky alone and shares its shader with other sheltered pools', () => {
  const compile = material => {
    const { vertexShader, fragmentShader } = ShaderLib.standard,
      shader = { uniforms: {}, vertexShader, fragmentShader };
    material.onBeforeCompile(shader);
    return shader;
  };
  const open = createBasinWaterMaterial(),
    shaded = createBasinWaterMaterial({ skyShare: 0.25 }),
    enclosed = createBasinWaterMaterial({ skyShare: 0 }),
    shader = compile(shaded);
  assert.doesNotMatch(compile(open).fragmentShader, /uBasinSky/);
  assert.notEqual(shaded.customProgramCacheKey(), open.customProgramCacheKey());
  assert.equal(enclosed.customProgramCacheKey(), shaded.customProgramCacheKey());
  assert.equal(shader.uniforms.uBasinSky.value, 0.25);
  assert.equal(compile(enclosed).uniforms.uBasinSky.value, 0);
  assert.match(shader.fragmentShader, /uBasinSky\) \* reflectedLight\.indirectSpecular/);
  assert.match(shader.fragmentShader, /basinGlance/);
  for (const material of [open, shaded, enclosed]) material.dispose();
});
