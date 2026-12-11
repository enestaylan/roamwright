import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AO_FS, BLOOM, GRADE_LOOK, postShaders } from '../rendering/post-shaders.js';
import { TAA_FS, createTemporalAA, taaFragment } from '../rendering/taa.js';
import { createFarShadow, installFarShadowShader } from '../rendering/far-shadow.js';
import { createBloomPass } from '../rendering/post-bloom.js';
import { createSkyOcclusion, createSkyOcclusionShader } from '../rendering/sky-occlusion.js';
import { weatheredWallGLSL } from '../rendering/surface-snippets.js';
import { triplanarColor } from '../rendering/surface-projection.js';
import { GROUND_DRAPE_FRAGMENT } from '../rendering/ground-drape.js';
import { terrainReliefGLSL } from '../rendering/terrain-rock.js';

test('the default grade leaves the picture as tone mapping made it', () => {
  const { GRADE, FINAL_FS, PRESENT_FS, look } = postShaders();
  assert.deepEqual(look, GRADE_LOOK);
  assert.match(GRADE, /\(3\.0 - 2\.0 \* sceneColor\), 0\.0\);/, 'no contrast');
  assert.match(GRADE, /mix\(vec3\(1\.0, 1\.0, 1\.0\), vec3\(1\.0, 1\.0, 1\.0\), smoothstep\(0\.0, 0\.75, l\)\)/, 'no split tone');
  assert.equal(look.saturation, 1);
  assert.equal(look.vignette, 0);
  assert.ok(FINAL_FS.includes(GRADE) && PRESENT_FS.includes(GRADE), 'both grading passes carry the grade');
});

test("the bloom and the grade are written from the caller's figures", () => {
  const { BLUR_FS, GRADE, bloom, look } = postShaders({
    bloom: { threshold: 0.9, knee: 0.3, kernels: [4, 6] },
    grade: { contrast: 0.2, shadowTint: [0.9, 1, 1.1], lightTint: [1.1, 1, 0.9], vignetteFrom: 0.3, vignetteStretch: 2, saturation: 0.8 },
  });
  assert.match(BLUR_FS, /smoothstep\(0\.900, 1\.200, lum\)/);
  assert.match(BLUR_FS, /uniform float uK\[6\]/, 'as many taps as the widest kernel');
  assert.equal(bloom.strength, BLOOM.strength, 'figures not given keep their defaults');
  assert.match(GRADE, /2\.0 \* sceneColor\), 0\.2\);/);
  assert.match(GRADE, /mix\(vec3\(0\.9, 1\.0, 1\.1\), vec3\(1\.1, 1\.0, 0\.9\)/);
  assert.match(GRADE, /smoothstep\(0\.3, 1\.0, dot\(q, q\) \* 2\.0\)/);
  assert.equal(look.saturation, 0.8);
});

test('only an unchanged unjittered camera reads history at the same texel', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.5, 0.2, 500);
  const taa = createTemporalAA(camera, { now: () => 0 });
  function frame() {
    camera.updateMatrixWorld();
    taa.jitterLens(301, 203);
    taa.steadyLens();
    return taa.taaUniforms.uStill.value;
  }
  frame();
  assert.equal(frame(), 1);
  camera.position.x += 1e-9;
  assert.equal(frame(), 0);
  camera.rotateY(0.01);
  assert.equal(frame(), 0);
  camera.fov += 1;
  camera.updateProjectionMatrix();
  assert.equal(frame(), 0);
  assert.equal(frame(), 1);
  taa.sizeHistory(451, 305);
  frame();
  assert.equal(taa.taaUniforms.uFresh.value, 1);
});

test('TAA, far-shadow, and sky-occlusion accept caller options and optional warmup', async () => {
  const customTaa = taaFragment({ keep: 0.1, keepMoving: 0.35, clipStill: 1.8 });
  assert.match(customTaa, /mix\(0\.100, 0\.350/);
  assert.match(customTaa, /mix\(1\.80, 1\.00/);
  let clock = 0;
  const camera = new THREE.PerspectiveCamera(60, 1.5, 0.2, 500);
  camera.updateMatrixWorld();
  const taa = createTemporalAA(camera, { jitterPoints: 4, jumpDistance: 5, staleMs: 100, now: () => clock });
  taa.jitterLens(100, 100);
  const firstJit = taa.taaUniforms.uJit.value.clone();
  taa.steadyLens();
  clock = 200;
  taa.jitterLens(100, 100);
  assert.equal(taa.taaUniforms.uFresh.value, 1, 'stale frame resets history');
  taa.steadyLens();
  for (let i = 0; i < 3; i++) {
    clock += 16;
    taa.jitterLens(100, 100);
    taa.steadyLens();
  }
  assert.ok(taa.taaUniforms.uJit.value.distanceTo(firstJit) < 1e-6, '4-point jitter cycle wraps on 5th step');

  const chunks = {
    lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin,
    shadowmap_pars_fragment: THREE.ShaderChunk.shadowmap_pars_fragment,
  };
  installFarShadowShader({ nearDepth: 120, farDepth: 900, edgeFade: [0.7, 0.95], farEdgeFade: [0.72, 0.96], chunks });
  assert.match(chunks.shadowmap_pars_fragment, /smoothstep\(0\.7, 0\.95/);
  assert.match(chunks.shadowmap_pars_fragment, /smoothstep\(0\.72, 0\.96/);
  const noFarFade = {
    lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin,
    shadowmap_pars_fragment: THREE.ShaderChunk.shadowmap_pars_fragment,
  };
  installFarShadowShader({ nearDepth: 120, farDepth: 900, farEdgeFade: null, chunks: noFarFade });
  assert.doesNotMatch(noFarFade.shadowmap_pars_fragment, /fFade/);
  const shadow = createFarShadow({
    scene: new THREE.Scene(),
    camera,
    direction: new THREE.Vector3(0.4, 0.8, 0.4).normalize(),
    ground: () => 5,
    config: { lift: 200, back: 200, bias: 0.5, normalBias: 0.2, range: 100, above: 30, lead: 0.4, step: 10, turn: 0.99, every: 1 },
    mapSize: 512,
    reliefSteps: 4,
    spanDivisions: 2,
  });
  shadow.update(1);
  assert.equal(shadow.light.shadow.needsUpdate, true);
  shadow.dispose();

  const { uniforms } = createSkyOcclusionShader({ minimum: 0.35, underCover: 0.1 });
  const occ = createSkyOcclusion({
    renderer: { compileAsync: async () => {} },
    scene: new THREE.Scene(),
    camera,
    uniforms,
    config: { size: 32, half: 20, depth: 60, above: 30, step: 4, every: 1 },
    samples: [2, 6],
    ground: () => 0,
    strength: () => 0,
  });
  await occ.warm(new THREE.Group());
  occ.dispose();
});

test("the TAA program reads the last frame back at this frame's texel and blends it with what was drawn", () => {
  for (const needed of ['tHistory', 'uReproj', 'uJit', 'gl_FragCoord'])
    assert.match(TAA_FS, new RegExp(`\\b${needed}\\b`), `${needed} is in the program`);
  assert.match(TAA_FS, /texture2D\(\s*tHistory/);
});

test('far-shadow uses hardware PCF for default far radii and skips blocker/shadow lookups when occluded', () => {
  const chunks = {
    lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin,
    shadowmap_pars_fragment: THREE.ShaderChunk.shadowmap_pars_fragment,
  };
  installFarShadowShader({ nearDepth: 120, farDepth: 900, chunks });
  assert.match(chunks.shadowmap_pars_fragment, /sampleFarShadow\(coord, fc\)/);
  assert.match(chunks.shadowmap_pars_fragment, /texture\(directionalShadowMap\[1\], vec3\(fc\.xy, fz\)\)/);
  assert.match(chunks.shadowmap_pars_fragment, /if \(close > 0\.0\)/);
  assert.match(chunks.lights_fragment_begin, /vHorizonSun > 0\.001/);
});

test('bloom pairs adjacent Gaussian taps for linear passes while keeping the bright pass at texel centres', () => {
  const shaders = postShaders();
  const sceneRT = new THREE.WebGLRenderTarget(16, 16);
  const bloom = createBloomPass(shaders, sceneRT);
  const firstH = bloom.levels[0].hMat.uniforms;
  const firstV = bloom.levels[0].vMat.uniforms;
  assert.deepEqual(firstH.uOff.value, [0, 1, 2], 'bright pass stays at integer texel offsets');
  assert.equal(firstH.uTaps.value, 3);
  assert.equal(firstV.uTaps.value, 2, '3-tap linear pass pairs offsets 1 and 2 into one bilinear tap');
  // Every linear level preserves the exact discrete Gaussian sum and first moment of its paired taps.
  for (let i = 0; i < bloom.levels.length; i++) {
    const k = shaders.bloom.kernels[i];
    const u = bloom.levels[i].vMat.uniforms;
    const raw = Array.from({ length: k }, (_, j) => (0.39894 * Math.exp((-0.5 * j * j) / (k * k))) / k);
    const rawSum = raw[0] + 2 * raw.slice(1).reduce((a, b) => a + b, 0);
    const pairSum = u.uK.value[0] + 2 * u.uK.value.slice(1).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(rawSum - pairSum) < 1e-12, `level ${i} weight sum preserved`);
    const rawMoment = raw.reduce((a, w, j) => a + w * j, 0);
    const pairMoment = u.uK.value.reduce((a, w, j) => a + w * u.uOff.value[j], 0);
    assert.ok(Math.abs(rawMoment - pairMoment) < 1e-12, `level ${i} first moment preserved`);
  }
  bloom.dispose();
  sceneRT.dispose();
});

test('AO rotation matrix, weatheredWall guards and terrainRelief distance early-out stay in shaders', () => {
  assert.match(AO_FS, /const mat2 ROT = mat2/);
  assert.match(AO_FS, /const mat2 ROT2 = mat2/);
  assert.match(AO_FS, /if \(dist < 90\.0\)/);
  assert.match(AO_FS, /const float RAD\[14\]/);
  const wall = weatheredWallGLSL({ wash: 'uFloors.y', dustTint: 'vec3(0.5)', lampWash: false, enabled: 'uFloors.x' });
  assert.match(wall, /if \(upr > 0\.5\)/);
  assert.match(wall, /if \(wallHeight < 1\.8\)/);
  assert.match(wall, /if \(wvxW < 0\.05\)/);
  assert.match(terrainReliefGLSL, /if \(dist2 >= maxD \* maxD\) return normal;/);
  const tri = triplanarColor({ texture: 'uTex', scale: '0.2', gain: '1.0', height: 'gH' });
  assert.match(tri, /if \(bw\.x > 0\.0\) tx \+= textureGrad/);
  assert.match(GROUND_DRAPE_FRAGMENT, /if \(diffuseColor\.a > 0\.001\)/);
  assert.match(GROUND_DRAPE_FRAGMENT, /if \(printSeen > 0\.0\)/);
});
