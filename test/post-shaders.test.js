import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AO_BLUR_FS, BLOOM, GRADE_LOOK, occlusionShader, postShaders } from '../rendering/picture/post-shaders.js';
import { TAA_FS, createTemporalAA, taaFragment } from '../rendering/picture/taa.js';
import { createFarShadow, installFarShadowShader } from '../rendering/shadows/far-shadow.js';
import { changing } from '../rendering/materials/material-lod.js';
import { createBloomPass } from '../rendering/picture/post-bloom.js';
import { createSkyOcclusion, createSkyOcclusionShader } from '../rendering/light/sky-occlusion.js';

test('the default grade leaves the picture as tone mapping made it', () => {
  const { GRADE, FINAL_FS, PRESENT_FS, look } = postShaders();
  assert.deepEqual(look, GRADE_LOOK);
  assert.doesNotMatch(GRADE, /uOpen/);
  assert.match(GRADE, /\(3\.0 - 2\.0 \* sceneColor\), 0\.0\);/, 'no contrast');
  assert.match(GRADE, /mix\(vec3\(1\.0, 1\.0, 1\.0\), vec3\(1\.0, 1\.0, 1\.0\), smoothstep\(0\.0, 0\.75, l\)\)/, 'no split tone');
  assert.equal(look.saturation, 1);
  assert.equal(look.vignette, 0);
  assert.ok(FINAL_FS.includes(GRADE) && PRESENT_FS.includes(GRADE), 'both grading passes carry the grade');
});

test("the bloom and the grade are written from the caller's figures", () => {
  const { BLUR_FS, GRADE, bloom, look } = postShaders({
    bloom: { threshold: 0.9, knee: 0.3, kernels: [4, 6] },
    grade: {
      open: 1.5,
      contrast: 0.2,
      shadowTint: [0.9, 1, 1.1],
      lightTint: [1.1, 1, 0.9],
      vignetteFrom: 0.3,
      vignetteStretch: 2,
      saturation: 0.8,
    },
  });
  assert.match(BLUR_FS, /smoothstep\(0\.900, 1\.200, lum\)/);
  assert.match(BLUR_FS, /uniform float uK\[6\]/, 'as many taps as the widest kernel');
  assert.equal(bloom.strength, BLOOM.strength, 'figures not given keep their defaults');
  assert.match(GRADE, /2\.0 \* sceneColor\), 0\.2\);/);
  assert.match(GRADE, /mix\(vec3\(0\.9, 1\.0, 1\.1\), vec3\(1\.1, 1\.0, 0\.9\)/);
  assert.match(GRADE, /smoothstep\(0\.3, 1\.0, dot\(q, q\) \* 2\.0\)/);
  assert.equal(look.saturation, 0.8);
  assert.match(GRADE, /uniform float uOpen/);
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

test('what dissolves is scattered anew in each frame that is smoothed over time, and evenly', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.5, 0.2, 500),
    taa = createTemporalAA(camera, { now: () => 0 }),
    steps = Array.from({ length: 8 }, () => {
      taa.jitterLens(100, 100);
      const step = changing.scatter.value;
      taa.steadyLens();
      assert.equal(changing.scatter.value, 0, 'and stands still for whatever else is drawn');
      return step;
    }).sort((a, b) => a - b);
  steps.forEach((step, i) => assert.ok((steps[i + 1] ?? steps[0] + 1) - step < 0.24 && step >= 0 && step < 1, `${steps}`));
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

  // At 50 km from the origin with stillness=1, periodic refreshes below FAR.turn hold the far shadow's direction and texel grid steady.
  const farCam = new THREE.PerspectiveCamera(60, 1.5, 0.5, 5000);
  farCam.position.set(30000, 20, 40000);
  farCam.updateMatrixWorld(true);
  const farDir = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  const farShadow = createFarShadow({
    scene: new THREE.Scene(),
    camera: farCam,
    direction: farDir,
    ground: () => 5,
    config: {
      lift: 2000,
      back: 2000,
      bias: 1,
      normalBias: 2,
      range: 1000,
      above: 100,
      lead: 0.4,
      step: 200,
      turn: Math.cos((0.25 * Math.PI) / 180),
      every: 1,
    },
    mapSize: 1024,
    reliefSteps: 4,
    spanDivisions: 4,
    stillness: 1,
  });
  assert.equal(farShadow.update(0.1), true);
  const firstPos = farShadow.light.position.clone();
  const firstTarget = farShadow.light.target.position.clone();
  farShadow.light.shadow.needsUpdate = false;
  // Turn by 0.05 deg (< 0.25 deg threshold) and trigger a periodic FAR.every refresh: grid and direction must hold still.
  const tiny = (0.05 * Math.PI) / 180;
  farDir
    .set(farDir.x * Math.cos(tiny) - farDir.z * Math.sin(tiny), farDir.y, farDir.x * Math.sin(tiny) + farDir.z * Math.cos(tiny))
    .normalize();
  assert.equal(farShadow.update(1.5), true);
  assert.deepEqual(farShadow.light.position.toArray(), firstPos.toArray());
  assert.deepEqual(farShadow.light.target.position.toArray(), firstTarget.toArray());
  // Turn past 0.25 deg: direction updates immediately.
  const big = (0.5 * Math.PI) / 180;
  farDir
    .set(farDir.x * Math.cos(big) - farDir.z * Math.sin(big), farDir.y, farDir.x * Math.sin(big) + farDir.z * Math.cos(big))
    .normalize();
  assert.equal(farShadow.update(0.1), true);
  const updatedDir = farShadow.light.position.clone().sub(farShadow.light.target.position).normalize();
  assert.ok(updatedDir.distanceTo(farDir) < 1e-6);
  farShadow.dispose();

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

test('the AO pass uses bounded horizon taps with 4x4 Bayer rotation, distance guard, bilateral blur, and quadratic upsample', () => {
  assert.match(occlusionShader(), /const mat2 ROT = mat2/);
  assert.match(occlusionShader(), /const mat2 ROT2 = mat2/);
  assert.match(occlusionShader(), /if \(dist < 90\.0\)/);
  assert.match(occlusionShader(), /const float RING\[8\]/);
  assert.match(occlusionShader(), /sinBias/);
  // what lies further off than the taps reach on the screen does not shade: an arm held before the chest leaves no smear beside it
  assert.match(occlusionShader(), /near = min\(rad, reach\)/);
  assert.equal(occlusionShader().match(/1\.0 - smoothstep\(near, near \* 2\.0, max\(len, height \* planeScale\)\)/g).length, 2);
  assert.match(AO_BLUR_FS, /if \(z0 >= 240\.0\)/, 'bilateral AO blur early-outs on sky pixels');
  assert.match(AO_BLUR_FS, /exp2\(/, 'bilateral AO blur uses safe squared exponential weights');
  assert.match(AO_BLUR_FS, /gl_FragColor = vec4\(aoS \/ wS, z0, 0\.0, 1\.0\)/, 'bilateral AO blur keeps exact linear depth in .g');
  const { FINAL_FS } = postShaders();
  assert.match(FINAL_FS, /rel \* rel \* 120\.0/, 'final pass uses quadratic depth weight for smooth curved skin without edge halos');
});

test('taa.fast uses a 5-tap cross neighbourhood and 1-tap history/depth, and raySteps scales shaft taps', () => {
  const full = postShaders();
  const fast = postShaders({ taa: { fast: true }, raySteps: 16 });
  assert.match(full.FINAL_FS, /m1 \/ 9\.0/, 'default TAA uses 9-tap 3x3 neighbourhood');
  assert.match(fast.FINAL_FS, /m1 \* 0\.2/, 'fast TAA uses 5-tap cross neighbourhood');
  assert.doesNotMatch(fast.FINAL_FS, /for \(int k = 0; k < 4; k\+\+\)/, 'fast TAA skips 4-corner depth dilation');
  assert.match(
    fast.FINAL_FS,
    /lastAt\(vec2 uv\)\{ return max\(texture2D\(tHistory, uv\)\.rgb, 0\.0\); \}/,
    'fast TAA uses single linear tap',
  );
  assert.match(full.RAY_FS, /i < 30/, 'default shaft pass uses 30 taps');
  assert.match(fast.RAY_FS, /i < 16/, 'custom raySteps scales shaft loop');
});

test('bloom supports custom startDivisor and fewer levels for compact performance chains', () => {
  const compact = postShaders({ bloom: { startDivisor: 4, kernels: [3, 5, 7], factors: [1.0, 0.72, 0.44] } });
  assert.equal(compact.bloom.startDivisor, 4);
  assert.match(compact.BLOOM_COMBINE_FS, /uniform vec3 uBloomW\[3\]/);
  assert.doesNotMatch(compact.BLOOM_COMBINE_FS, /tBloom3/);
  const sceneRT = new THREE.WebGLRenderTarget(64, 32);
  const bloom = createBloomPass(compact, sceneRT);
  bloom.setSize(640, 320);
  assert.equal(bloom.levels.length, 3);
  assert.deepEqual(bloom.levels[0].size, [160, 80], 'level 0 starts at quarter resolution');
  assert.deepEqual(bloom.levels[1].size, [80, 40]);
  assert.deepEqual(bloom.levels[2].size, [40, 20]);
  bloom.dispose();
  sceneRT.dispose();
});

test('what moves by itself is found by the depth the running picture keeps, and the fast picture keeps none', () => {
  const full = taaFragment(),
    fast = taaFragment({ fast: true });
  assert.match(full, /float slid\(float depth\)/);
  assert.match(
    full,
    /mix\(max\(mix\(0\.060, 0\.200[^;]*0\.200 \* walked\), 0\.700, own\)/,
    'more of this frame is taken where something moved',
  );
  assert.doesNotMatch(fast, /float slid\(|depthKept|uJitLast/);
  assert.match(postShaders().FINAL_FS, /depthKept\(depth\)\);/);
  assert.doesNotMatch(postShaders({ taa: { fast: true } }).FINAL_FS, /depthKept/);
  const camera = new THREE.PerspectiveCamera(),
    taa = createTemporalAA(camera, { now: () => 0 });
  taa.jitterLens(100, 100);
  const first = taa.taaUniforms.uJit.value.clone();
  taa.steadyLens();
  taa.jitterLens(100, 100);
  assert.ok(taa.taaUniforms.uJitLast.value.equals(first), "the last frame's offset is kept");
});

test('what is thinner than a pixel is kept for as many frames as the lens has steps, and by the full picture alone', () => {
  const full = taaFragment(),
    fast = taaFragment({ fast: true });
  assert.match(full, /thinFor = 8\.0/, 'as many frames as the eight steps of the lens');
  assert.match(
    full,
    /mix\(before, history, 0\.6\d* \* held\)/,
    'the running picture is clipped less there, yet never left as it is: what stood there before would shine through',
  );
  assert.doesNotMatch(fast, /thinFor|held/);
  assert.match(taaFragment({ thinFrames: 0 }), /thinFor = 0\.0/, 'none where a world wants none');
});

test('nothing thin is remembered of whoever walks near the lens, nor for a while where they were', () => {
  const full = taaFragment(),
    theirs = full.indexOf('float theirs = walked'),
    beside = full.indexOf('walked = 0.0; }'),
    forgets = full.search(/if \(theirs > 0\.5\) \{ leftFor = 4\.0+; thinFor = 0\.0; \}/),
    keeps = full.search(/movedFor < 0\.5 && leftFor < 0\.5\) thinFor = 8\.0/);
  assert.ok(theirs > 0 && theirs < beside, 'theirs is what lies in their reach, also where it is taken for a thing beside them');
  assert.ok(forgets > beside && keeps > forgets, 'it is forgotten before anything thin is looked for');
  assert.doesNotMatch(taaFragment({ fast: true }), /leftFor|theirs/, 'a weak device is spared it');
});

test('the smaller levels of the bloom are blurred both ways at once, and the first across and then down', () => {
  const passesOf = bloom => {
    const pass = createBloomPass(postShaders({ bloom }), new THREE.WebGLRenderTarget(16, 16)),
      drawn = [];
    pass.setSize(640, 320);
    pass.render({ setRenderTarget: target => drawn.push(target.width), render() {} });
    assert.equal(pass.wide.width, pass.levels[1].size[0]);
    pass.dispose();
    return drawn;
  };
  assert.deepEqual(passesOf({}), [320, 320, 160, 80, 40, 20, 160]);
  assert.deepEqual(passesOf({ startDivisor: 4, kernels: [3, 5, 7], factors: [1, 0.7, 0.4] }), [160, 160, 80, 40, 80]);
  // from the whole picture on, and with a kernel wider than pays, across and down as before
  assert.deepEqual(passesOf({ startDivisor: 1, kernels: [6, 10], factors: [1, 0.7] }), [640, 640, 320, 320, 320]);
  assert.deepEqual(passesOf({ kernels: [3, 13], factors: [1, 0.7] }), [320, 320, 160, 160, 160]);
});
