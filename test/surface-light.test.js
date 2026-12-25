import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, ShaderChunk } from 'three';
import {
  patchMatteGroundLight,
  patchMatteSurfaceLight,
  skipUnusedMetallicMultiscattering,
  thinSurfaceLight,
  updateMatteEnvironment,
} from '../rendering/materials/surface-light.js';
import { createStrataMaterial } from '../rendering/land/strata-material.js';

test('patchMatteGroundLight installs diffuse ground lighting, analytical IBL uniforms, and strips point-light shadows', () => {
  const shader = {
    uniforms: {},
    vertexShader: '#include <shadowmap_pars_vertex>\n#include <shadowmap_vertex>',
    fragmentShader:
      '#include <common>\n#include <shadowmap_pars_fragment>\n#include <lights_physical_fragment>\n#include <lights_fragment_begin>',
  };
  const uniforms = { uGroundLift: { value: 0.2 }, uEnvSky: { value: {} }, uEnvGround: { value: {} } };
  patchMatteGroundLight(shader, uniforms, { horizonExpr: 'vHorizonSun', skyOpenExpr: 'skyOpen(normal)' });
  assert.strictEqual(shader.uniforms.uGroundLift, uniforms.uGroundLift);
  assert.strictEqual(shader.uniforms.uEnvSky, uniforms.uEnvSky);
  assert.strictEqual(shader.uniforms.uEnvGround, uniforms.uEnvGround);
  assert.match(shader.fragmentShader, /uniform vec3 uEnvSky, uEnvGround;/);
  assert.match(shader.fragmentShader, /irr \*= \(skyOpen\(normal\)\);/);
  assert.match(shader.fragmentShader, /float horVis = \(vHorizonSun\);/);
  assert.match(shader.fragmentShader, /sunShadow\(\)/);
  assert.match(shader.fragmentShader, /#include <fog_fragment>\s*return;/);
  assert.doesNotMatch(shader.vertexShader, /NUM_POINT_LIGHT_SHADOWS/);
  assert.doesNotMatch(shader.fragmentShader, /NUM_POINT_LIGHT_SHADOWS/);
});

test('patchMatteSurfaceLight installs per-pixel diffuse surface lighting, skips backface sunShadow, and keeps skyOpen and extraIrradiance', () => {
  const shader = {
    uniforms: {},
    vertexShader: '#include <shadowmap_pars_vertex>\n#include <shadowmap_vertex>',
    fragmentShader:
      '#include <common>\n#include <shadowmap_pars_fragment>\n#include <lights_physical_fragment>\n#include <lights_fragment_begin>',
  };
  const uniforms = { uEnvSky: { value: {} }, uEnvGround: { value: {} } };
  patchMatteSurfaceLight(shader, uniforms, {
    skyOpenExpr: 'skyOpen(normal)',
    extraIrradiance: 'irradiance += vec3(0.1) * uNight;',
  });
  assert.strictEqual(shader.uniforms.uEnvSky, uniforms.uEnvSky);
  assert.strictEqual(shader.uniforms.uEnvGround, uniforms.uEnvGround);
  assert.match(shader.fragmentShader, /irradiance \+= vec3\(0\.1\) \* uNight;/);
  assert.match(shader.fragmentShader, /irradiance \*= \(skyOpen\(normal\)\);/);
  assert.match(shader.fragmentShader, /if \( ndl0 > 0\.0 \)/);
  assert.match(shader.fragmentShader, /#include <fog_fragment>\s*return;/);
  assert.doesNotMatch(shader.vertexShader, /NUM_POINT_LIGHT_SHADOWS/);
  assert.doesNotMatch(shader.fragmentShader, /NUM_POINT_LIGHT_SHADOWS/);
});

test('patchMatteGroundLight and patchMatteSurfaceLight use one-tap leanSunShadow when oneTapShadow is true', () => {
  const make = () => ({
    uniforms: {},
    vertexShader: '#include <shadowmap_pars_vertex>\n#include <shadowmap_vertex>',
    fragmentShader:
      '#include <common>\n#include <clipping_planes_pars_fragment>\n#include <shadowmap_pars_fragment>\n#include <lights_physical_fragment>\n#include <lights_fragment_begin>',
  });
  const uniforms = { uGroundLift: { value: 0.2 }, uEnvSky: { value: {} }, uEnvGround: { value: {} } };
  const ground = make();
  patchMatteGroundLight(ground, uniforms, { oneTapShadow: true });
  assert.match(ground.fragmentShader, /float leanSunShadow\(\)/);
  assert.match(ground.fragmentShader, /leanSunShadow\(\)/);
  assert.doesNotMatch(ground.fragmentShader, /sunShadow\(\)/);
  const surf = make();
  patchMatteSurfaceLight(surf, uniforms, { oneTapShadow: true });
  assert.match(surf.fragmentShader, /float leanSunShadow\(\)/);
  assert.match(surf.fragmentShader, /leanSunShadow\(\)/);
  assert.doesNotMatch(surf.fragmentShader, /sunShadow\(\)/);
  // Applying patchMatteSurfaceLight after leanLit already declared leanSunShadow must not duplicate the function definition.
  patchMatteSurfaceLight(surf, uniforms, { oneTapShadow: true });
  assert.equal(surf.fragmentShader.match(/float leanSunShadow\(\)/g).length, 1);
});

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

test('createStrataMaterial applies matteLight only when enabled and preserves desktop cache key when off', () => {
  const palette = {
    dark: [0.1, 0.1, 0.1],
    light: [0.5, 0.5, 0.5],
    iron: [0.4, 0.2, 0.1],
    shale: [0.2, 0.2, 0.2],
    dust: [0.4, 0.35, 0.3],
    lichen: [0.3, 0.35, 0.25],
    crust: [0.5, 0.3, 0.15],
    snow: [0.9, 0.9, 0.9],
  };
  const base = createStrataMaterial({ texture: null, palette }).material;
  const off = createStrataMaterial({
    texture: null,
    palette,
    matteLight: { enabled: () => false, uniforms: { uEnvSky: { value: {} }, uEnvGround: { value: {} } } },
  }).material;
  const on = createStrataMaterial({
    texture: null,
    palette,
    matteLight: { enabled: () => true, uniforms: { uEnvSky: { value: {} }, uEnvGround: { value: {} } } },
  }).material;
  assert.equal(off.customProgramCacheKey(), base.customProgramCacheKey());
  assert.equal(on.customProgramCacheKey(), base.customProgramCacheKey() + ':matte');
  const shader = {
    uniforms: {},
    vertexShader:
      '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\n#include <shadowmap_pars_vertex>\n#include <shadowmap_vertex>',
    fragmentShader:
      '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <shadowmap_pars_fragment>\n#include <lights_physical_fragment>\n#include <lights_fragment_begin>',
  };
  on.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /uniform vec3 uEnvSky, uEnvGround;/);
  assert.match(shader.fragmentShader, /#include <fog_fragment>\s*return;/);
});

test('updateMatteEnvironment leans the sky term to the zenith by day, pulls it to a room hemisphere and scales the ground', () => {
  const uniforms = { uEnvSky: { value: new Color() }, uEnvGround: { value: new Color() } };
  const sky = { horizon: new Color(1, 0, 0), zenith: new Color(0, 0, 1) };
  const hemi = { color: new Color(0, 1, 0), groundColor: new Color(0.5, 0.5, 0.5) };
  updateMatteEnvironment(uniforms, sky, hemi, { scale: 2, day: 1, indoor: null });
  const lit = 2 * 1.15;
  assert.deepEqual(uniforms.uEnvSky.value.toArray(), [0.62 * lit, 0, 0.38 * lit]);
  assert.deepEqual(uniforms.uEnvGround.value.toArray(), [0.65, 0.65, 0.65]);
  updateMatteEnvironment(uniforms, sky, hemi, { scale: 2, day: 1, indoor: 1 });
  assert.deepEqual(uniforms.uEnvSky.value.toArray(), [0, 2, 0], 'a full indoor pull is the room hemisphere times the scale');
  const only = { uEnvGround: { value: new Color() } };
  updateMatteEnvironment(only, sky, hemi, { scale: 1, day: 0, indoor: null });
  assert.deepEqual(only.uEnvGround.value.toArray(), [0.325, 0.325, 0.325], 'a missing sky uniform is skipped');
});
