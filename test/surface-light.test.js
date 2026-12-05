import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderChunk } from 'three';
import { skipUnusedMetallicMultiscattering, thinSurfaceLight } from '../rendering/surface-light.js';

test('light through a thin surface reads the sun shadow only when asked, and then for its sunlit and glowing shares', () => {
  const open = thinSurfaceLight({ sky: 0.4, sun: 0.3, glow: 0.45, sunlight: 'uSunLight' }),
    shaded = thinSurfaceLight({ sky: 0.4, sun: 0.3, glow: 0.45, sunlight: 'uSunLight', shadowed: true });
  assert.doesNotMatch(open, /sunShadow/);
  assert.match(shaded, /throughShadow = sunShadow\(\)/);
  assert.equal(shaded.match(/\(uSunLight\) \* throughShadow/g).length, 2, 'the sun through the surface and its glow are both shaded');
  assert.match(shaded, /dot\( normal, directionalLights\[0\]\.direction \) < 0\.0/, 'only a face turned away from the sun reads it');
});

test('the probe computes metallic multiscattering only when its share can be used', () => {
  const cut = skipUnusedMetallicMultiscattering(ShaderChunk.lights_physical_pars_fragment);
  const metallic =
    'computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );';
  assert.ok(cut.includes(`if ( material.metalness > 0.0 ) ${metallic}`));
  assert.ok(
    cut.includes(
      'computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );',
    ),
  );
  assert.equal(skipUnusedMetallicMultiscattering(cut), cut, 'applying the cut twice changes nothing');
  assert.throws(() => skipUnusedMetallicMultiscattering('vec3 unknown;'), /not as expected/);
});
