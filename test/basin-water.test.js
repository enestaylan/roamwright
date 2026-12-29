// The trees or walls round a courtyard take away some of the sky mirrored in the water.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, ShaderLib } from 'three';
import { basinArea } from '../geometry/ground/basin.js';
import { createBasinWater, createBasinWaterMaterial } from '../rendering/water/basin-water.js';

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

test('one sheet has a colour and a clearness of its own, the others those of all', () => {
  const at = x => [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]], // prettier-ignore
    pond = basinArea({ points: at(0), y: 0, water: { color: 0x1d4b45, clear: 0.25 } }),
    pool = basinArea({ points: at(10), y: 0 }),
    { mesh, dispose } = createBasinWater({ basins: [pond, pool] }),
    hues = mesh.geometry.getAttribute('aHue'),
    { r, g, b } = new Color(0x1d4b45);
  [r, g, b, 0.8].forEach((value, i) => assert.ok(Math.abs(hues.array[i] - value) < 1e-6));
  assert.equal(hues.getW(hues.count - 1), 1);
  dispose();
  const plain = createBasinWater({ basins: [pool] });
  assert.equal(plain.mesh.geometry.getAttribute('aHue'), undefined);
  plain.dispose();
});
