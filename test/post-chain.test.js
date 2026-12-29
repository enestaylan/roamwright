import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPostProcessing } from 'roamwright/rendering/picture/post.js';
import { packedTarget } from 'roamwright/rendering/picture/post-targets.js';
import { sizeUpscale, createUpscale } from 'roamwright/rendering/picture/post-upscale.js';

// A stand-in renderer that names each target and scene by what the chain calls it, and keeps the draws of a frame.
function makeRecorder(names) {
  const log = [];
  const nameOf = thing => (thing === null ? 'screen' : (names.get(thing) ?? '?'));
  return {
    log,
    autoClear: true,
    clear() {},
    getClearColor(out) {
      return out.set(0x112233);
    },
    getClearAlpha() {
      return 0.5;
    },
    setClearColor() {},
    setRenderTarget(target) {
      log.push('>' + nameOf(target));
    },
    render(scene) {
      log.push(nameOf(scene));
    },
  };
}

// A stand-in composer on the target given, as `EffectComposer` is.
const composerOf = target => ({
  renderTarget1: target,
  renderTarget2: target.clone(),
  passes: [],
  disposed: false,
  addPass(pass) {
    this.passes.push(pass);
  },
  dispose() {
    this.disposed = true;
    this.renderTarget1.dispose();
    this.renderTarget2.dispose();
  },
});

// A chain on a stand-in renderer, with the names its draws are told by.
function makeChain({ canFloat = true, ...extra } = {}) {
  const names = new Map(),
    camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100),
    scene = new THREE.Scene(),
    fxScene = new THREE.Scene(),
    skyMask = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ uniforms: { tDepth: { value: null }, uPx: { value: new THREE.Vector2() } } }),
    ),
    recorder = Object.assign(makeRecorder(names), { extensions: { has: () => canFloat } }),
    pipeline = createPostProcessing({
      renderer: recorder,
      camera,
      scene,
      fxScene,
      skyMask,
      createComposer: composerOf,
      getFrame: () => 0,
      ...extra,
    });
  names.set(scene, 'scene').set(fxScene, 'particles');
  // Names what the chain built: its targets, its quads, and the running picture's and the eye's targets.
  const nameBuilt = () => {
    const { post, temporalAA, eyeAdaptation } = pipeline;
    names
      .set(post.sceneRT, 'sceneRT')
      .set(post.aoRT, 'aoRT')
      .set(post.aoBlurRT, 'aoBlurRT')
      .set(post.rayRT, 'rayRT')
      .set(post.maskRT, 'maskRT');
    names
      .set(post.aoScene, 'ao')
      .set(post.aoBlurScene, 'aoBlur')
      .set(post.rayScene, 'rays')
      .set(post.maskScene, 'mask')
      .set(post.dofScene, 'dof');
    names.set(pipeline.depthOfField.dof.target, 'dofRT');
    temporalAA.taaTargets().forEach((target, i) => names.set(target, 'history' + i));
    for (const [, target] of eyeAdaptation.eyeMaterials()) if (target) names.set(target, 'eye');
    const [low, full] = pipeline.upscaleTargets();
    if (low) names.set(low, 'low').set(full, 'full');
  };
  return { pipeline, recorder, names, nameBuilt, fxScene, skyMask };
}

// Counts distinct resources released and duplicate dispose events separately: a shared material must still be released only once.
function disposalOf(resources) {
  const disposed = new Set();
  let events = 0;
  for (const resource of resources)
    resource.addEventListener('dispose', () => {
      disposed.add(resource);
      events++;
    });
  return () => ({ created: resources.size, disposed: disposed.size, disposeEvents: events });
}

// The draws of one frame, as the composer makes them: the scene's pass, the bloom's and the final pass, then the particles over
// the scene's target.
function drawFrame({ pipeline, recorder }) {
  recorder.log.length = 0;
  for (const pass of pipeline.post.composer.passes) pass.render(recorder);
  return recorder.log.filter(entry => entry !== '?' && entry !== '>?');
}

test('the default grade omits the daylight control from labels and post passes', () => {
  const { pipeline } = makeChain();
  pipeline.setPost(true, 0, true);
  assert.ok(!('uOpen' in pipeline.grade));
  for (const [material] of pipeline.postMaterials()) assert.ok(!('uOpen' in material.uniforms));
});

test('the daylight lift follows one control when the picture changes quality', () => {
  const { pipeline } = makeChain({ grade: { open: 1.8 } });
  pipeline.setPost(true, 0, false);
  const lift = pipeline.grade.uOpen;
  assert.equal(lift.value, 1.8);
  assert.equal(pipeline.post.final.uniforms.uOpen, lift);
  lift.value = 0;
  pipeline.setPost(true, 0, true);
  assert.equal(pipeline.post.final.uniforms.uOpen, lift);
  assert.equal(lift.value, 0);
});

test('the chain is the scene pass, the bloom and the final pass, in that order, for every preset of samples, TAA and scale', () => {
  for (const [samples, taa, scale] of [
    [0, false, 1],
    [4, false, 1],
    [0, true, 1],
    [0, false, 0.625],
    [0, true, 0.625],
  ]) {
    const chain = makeChain(),
      { pipeline } = chain,
      { post } = pipeline;
    pipeline.setPost(true, samples, taa);
    post.scale = scale;
    pipeline.sizePost(1920, 1080);
    chain.nameBuilt();
    assert.deepEqual(
      post.composer.passes.map(pass => [pass.clear, pass.renderToScreen]),
      [
        [true, false],
        [true, false],
        [false, true],
      ],
    );
    assert.equal(post.composer.passes[1], post.bloom);
    assert.equal(post.composer.passes[2], post.final);
    assert.equal(post.sceneRT.samples, samples);
    assert.deepEqual(post.drawn, [Math.round(1920 * scale), Math.round(1080 * scale)]);
    assert.deepEqual([post.aoRT.width, post.aoRT.height], [Math.ceil(post.drawn[0] / 2), Math.ceil(post.drawn[1] / 2)]);
    assert.deepEqual([post.aoBlurRT.width, post.aoBlurRT.height], [Math.ceil(post.drawn[0] / 2), Math.ceil(post.drawn[1] / 2)]);
    post.final.uniforms.uRay.value = 0.1;
    const log = drawFrame(chain);
    assert.deepEqual(
      log.slice(0, 8),
      ['>sceneRT', 'scene', '>aoRT', 'ao', '>aoBlurRT', 'aoBlur', '>aoRT', 'aoBlur'],
      'the scene first, then its occlusion and separable half-size bilateral blur',
    );
    assert.deepEqual(log.slice(log.indexOf('>maskRT'), log.indexOf('>maskRT') + 4), ['>maskRT', 'mask', '>rayRT', 'rays']);
    // after the shafts, the bloom draws into targets of its own (unnamed here), then the final pass
    const finalTargets = log.slice(log.indexOf('rays') + 1).filter(entry => entry.startsWith('>'));
    assert.deepEqual(
      finalTargets,
      [
        ...(taa ? ['>history' + pipeline.temporalAA.taaTargets().indexOf(pipeline.temporalAA.historyNow())] : []),
        ...(scale < 1 ? ['>low', '>full'] : []),
        '>screen',
      ],
      'the running picture with TAA, then the screen, through the upscale where the world is drawn smaller',
    );
  }
});

test('the light shafts are drawn only while the final pass gives them a strength', () => {
  const chain = makeChain(),
    { pipeline } = chain;
  pipeline.setPost(true, 0, false);
  pipeline.sizePost(641, 361);
  chain.nameBuilt();
  // half size rounds up, so the last column and row of the scene have a half-size pixel over them
  for (const target of [pipeline.post.aoRT, pipeline.post.aoBlurRT, pipeline.post.rayRT, pipeline.post.maskRT]) {
    assert.deepEqual([target.width, target.height], [321, 181]);
  }
  for (const [strength, drawn] of [
    [0.1, true],
    [0.003, true],
    [0.002, false],
    [0, false],
  ]) {
    pipeline.post.final.uniforms.uRay.value = strength;
    assert.equal(drawFrame(chain).includes('rays'), drawn, `shafts at ${strength}`);
  }
});

test("the upscale's targets exist only while the world is drawn smaller than the screen", () => {
  const chain = makeChain(),
    { pipeline } = chain,
    { post } = pipeline;
  pipeline.setPost(true, 0, false);
  pipeline.sizePost(1600, 900);
  assert.deepEqual(pipeline.upscaleTargets(), [null, null]);
  post.scale = 0.5;
  pipeline.sizePost(1600, 900);
  const [low, full] = pipeline.upscaleTargets();
  assert.deepEqual([low.width, low.height, full.width, full.height], [800, 450, 1600, 900]);
  post.scale = 0.75;
  pipeline.sizePost(1600, 900);
  assert.deepEqual(pipeline.upscaleTargets(), [low, full], 'a new smaller size keeps the targets');
  assert.deepEqual([low.width, low.height], [1200, 675]);
  // (a target resized lets its buffers go too, so the count starts here)
  let released = 0;
  low.addEventListener('dispose', () => released++);
  full.addEventListener('dispose', () => released++);
  post.scale = 1;
  pipeline.sizePost(1600, 900);
  assert.deepEqual(pipeline.upscaleTargets(), [null, null]);
  assert.equal(released, 2, 'both are let go');
});

test('sizeUpscale reads the drawn size against the screen alone', () => {
  const upscale = createUpscale({ value: 0 });
  sizeUpscale(upscale, { drawnWidth: 1600, drawnHeight: 899, width: 1600, height: 900 });
  assert.ok(upscale.low, 'a row short is smaller');
  assert.deepEqual(upscale.easu.uniforms.uSrcSize.value.toArray(), [1600, 899]);
  assert.deepEqual(upscale.rcas.uniforms.uPx.value.toArray(), [1 / 1600, 1 / 900]);
  sizeUpscale(upscale, { drawnWidth: 1600, drawnHeight: 900, width: 1600, height: 900 });
  assert.equal(upscale.low, null);
});

test('postMaterials names every pass after the scene with the target it draws into', () => {
  for (const [taa, scale] of [
    [false, 1],
    [true, 1],
    [false, 0.5],
    [true, 0.5],
  ]) {
    const { pipeline } = makeChain(),
      { post } = pipeline;
    assert.deepEqual(pipeline.postMaterials(), [], 'nothing before the chain is built');
    pipeline.setPost(true, 0, taa);
    post.scale = scale;
    pipeline.sizePost(800, 600);
    const list = pipeline.postMaterials(),
      targetOf = material => list.find(([item]) => item === material)?.[1],
      [low, full] = pipeline.upscaleTargets();
    assert.ok(
      list.every(([material]) => material.isShaderMaterial),
      'only shader materials',
    );
    assert.equal(targetOf(post.aoMat), post.aoRT);
    assert.equal(targetOf(post.aoBlurMat), post.aoBlurRT);
    assert.equal(targetOf(post.rayMat), post.rayRT);
    assert.equal(targetOf(post.final.material), taa ? pipeline.temporalAA.historyNow() : low);
    for (const level of post.bloom.levels) {
      assert.equal(targetOf(level.hMat), level.h ?? undefined, 'a level blurred both ways at once has no pass across');
      assert.ok(list.some(([material, target]) => material === level.vMat && target === level.v));
    }
    assert.equal(targetOf(pipeline.depthOfField.dof.material), pipeline.depthOfField.dof.target);
    const present = list.find(([material, target]) => target === low && material !== post.final.material);
    assert.equal(!!present, taa, 'the present pass only with TAA');
    assert.equal(list.filter(([, target]) => target === null).length, 1, 'one pass draws onto the screen');
    if (scale < 1)
      assert.ok(
        list.some(([, target]) => target === full),
        'the upscale while the world is drawn smaller',
      );
    else assert.equal(full, null, 'and none while it is not');
  }
});

test('a depth made small for the occlusion is among the passes that are warmed', () => {
  const { pipeline } = makeChain({ occlusionSmallDepth: true });
  pipeline.setPost(true, 0, true);
  pipeline.sizePost(800, 600);
  const drawn = [];
  let into;
  pipeline.post.smallDepth.draw(
    { setRenderTarget: target => (into = target), render: scene => drawn.push([scene.children[0].material, into]) },
    null,
    new THREE.Vector2(),
  );
  assert.equal(drawn.length, 1);
  assert.ok(pipeline.postMaterials().some(([material, target]) => material === drawn[0][0] && target === drawn[0][1]));
});

test('a chain built anew releases every material, quad geometry and target it owned, once each', () => {
  const chain = makeChain(),
    { pipeline, skyMask } = chain,
    { post } = pipeline,
    geometries = new Set(),
    originalAdd = THREE.Scene.prototype.add;
  // The final pass's quads are private. Observe their construction rather than adding production record-keeping for a test.
  THREE.Scene.prototype.add = function (...objects) {
    for (const object of objects)
      if (object.isMesh && object !== skyMask && object.geometry?.type === 'PlaneGeometry') geometries.add(object.geometry);
    return originalAdd.apply(this, objects);
  };
  try {
    pipeline.setPost(true, 0, true);
  } finally {
    THREE.Scene.prototype.add = originalAdd;
  }
  assert.equal(geometries.size, 9, 'the fixture reaches every post-processing quad');
  const materials = new Set([
      post.aoMat,
      post.aoBlurMat,
      post.waterCover.material,
      post.rayMat,
      post.final.material,
      post.bloom.combineMat,
    ]),
    targets = new Set([
      post.sceneRT,
      post.aoRT,
      post.aoBlurRT,
      post.rayRT,
      post.maskRT,
      post.composer.renderTarget1,
      post.composer.renderTarget2,
      pipeline.depthOfField.dof.target,
      post.bloom.wide,
      ...pipeline.temporalAA.taaTargets(),
    ]);
  for (const level of post.bloom.levels) {
    materials.add(level.vMat);
    targets.add(level.v);
    if (!level.h) continue;
    materials.add(level.hMat);
    targets.add(level.h);
  }
  const persistent = new Set([skyMask.geometry, skyMask.material]);
  for (const [material] of pipeline.postMaterials()) if (!materials.has(material)) persistent.add(material);
  const released = {
      materials: disposalOf(materials),
      geometries: disposalOf(geometries),
      targets: disposalOf(targets),
    },
    sharedReleased = disposalOf(persistent);
  pipeline.setPost(true, 4, false);
  const counts = {},
    expected = {};
  for (const [kind, resources] of Object.entries({ materials, geometries, targets })) {
    counts[kind] = released[kind]();
    expected[kind] = { created: resources.size, disposed: resources.size, disposeEvents: resources.size };
  }
  assert.deepEqual(counts, expected, 'resources owned by the old chain');
  assert.deepEqual(sharedReleased(), { created: persistent.size, disposed: 0, disposeEvents: 0 }, 'shared resources survive');
});

test('a chain built anew lets the old targets go, and one asked for again as it stands is kept', () => {
  const { pipeline } = makeChain(),
    { post } = pipeline;
  pipeline.setPost(true, 0, false);
  const composer = post.composer,
    old = [
      post.sceneRT,
      post.aoRT,
      post.aoBlurRT,
      post.rayRT,
      post.maskRT,
      composer.renderTarget1,
      ...post.bloom.levels.map(level => level.v),
    ];
  let released = 0;
  for (const target of old) target.addEventListener('dispose', () => released++);
  pipeline.setPost(true, 0, false);
  assert.equal(post.composer, composer, 'the same settings keep the chain');
  pipeline.setPost(false, 0, false);
  assert.equal(post.composer, composer, 'switching off keeps it for when it comes back');
  pipeline.setPost(true, 4, false);
  assert.notEqual(post.composer, composer);
  assert.equal(released, old.length, 'every old target let go');
  assert.equal(composer.disposed, true, 'the old composer and its copy pass are let go');
  assert.equal(post.sceneRT.samples, 4);
});

test('particles fade into the scene only over a target of one sample a pixel', () => {
  for (const samples of [0, 4]) {
    const chain = makeChain(),
      { pipeline, recorder, fxScene } = chain;
    pipeline.setPost(true, samples, false);
    pipeline.sizePost(400, 300);
    pipeline.drawParticles(recorder, pipeline.post.sceneRT);
    assert.equal(recorder.log.length, 0, 'no particle shown, nothing drawn');
    fxScene.add(new THREE.Sprite());
    pipeline.drawParticles(recorder, pipeline.post.sceneRT);
    assert.equal(pipeline.sceneDepth.uSoft.value, samples ? 0 : 1);
    if (!samples) assert.equal(pipeline.sceneDepth.uDepth.value, pipeline.post.aoRT.texture);
    assert.equal(pipeline.post.sceneRT.resolveDepthBuffer, true, "the target's depth resolves again after them");
    assert.equal(recorder.autoClear, true);
    pipeline.drawParticles(recorder, null);
    assert.equal(pipeline.sceneDepth.uSoft.value, 0, 'never over the screen');
  }
});

test('half-resolution particles draw into a half-size target, composite over the scene, and restore material state', () => {
  const { pipeline, recorder, fxScene } = makeChain({ halfResParticles: true });
  pipeline.setPost(true, 0, false);
  pipeline.sizePost(400, 300);
  assert.ok(pipeline.post.fxRT, 'half-res particle target created');
  assert.equal(pipeline.post.fxRT.width, 200);
  assert.equal(pipeline.post.fxRT.height, 150);
  assert.ok(
    pipeline.postMaterials().some(([m]) => m === pipeline.post.fxCompMat),
    'composite material included for warmup',
  );
  const alphaMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ blending: THREE.NormalBlending }));
  const addMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending }));
  fxScene.add(alphaMesh, addMesh);
  pipeline.drawParticles(recorder, pipeline.post.sceneRT);
  assert.equal(pipeline.sceneDepth.uSoft.value, 2);
  assert.equal(alphaMesh.material.blending, THREE.NormalBlending, 'normal blending restored');
  assert.equal(addMesh.material.blending, THREE.AdditiveBlending, 'additive blending restored');
  assert.equal(alphaMesh.material.depthTest, true, 'depthTest restored');
  // A warm draw of the particles builds this pass's pipelines: into its target, with the materials set as the pass sets them.
  assert.equal(pipeline.particlesTarget(), pipeline.post.fxRT);
  const seen = [];
  pipeline.asParticlesDraw(() => seen.push(addMesh.material.blending, addMesh.material.blendSrc, alphaMesh.material.depthTest));
  assert.deepEqual(seen, [THREE.CustomBlending, THREE.OneFactor, false]);
  assert.equal(addMesh.material.blending, THREE.AdditiveBlending, 'restored after the warm draw');
  let disposed = false;
  pipeline.post.fxRT.dispose = () => {
    disposed = true;
  };
  pipeline.setPost(true, 4, false);
  assert.equal(disposed, true, 'half-res target disposed on chain rebuild');
  // Over a target of more than one sample the particles draw as they are, into the scene's target.
  assert.equal(pipeline.particlesTarget(), null);
  pipeline.asParticlesDraw(() => seen.push(addMesh.material.blending));
  assert.equal(seen.at(-1), THREE.AdditiveBlending);
});

test('a packed target holds colour in 32 bits a pixel', () => {
  const target = packedTarget(8, 4, { depthBuffer: false });
  assert.equal(target.texture.internalFormat, 'R11F_G11F_B10F');
  assert.equal(target.texture.format, THREE.RGBFormat);
  assert.equal(target.texture.type, THREE.HalfFloatType);
  assert.equal(target.depthBuffer, false);
});

test('bloomEvery and eyeEvery skip intermediate frames while drawing first frame and after resize', () => {
  let frame = 0;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  const scene = new THREE.Scene();
  const fxScene = new THREE.Scene();
  const skyMask = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms: { tDepth: { value: null }, uPx: { value: new THREE.Vector2() } } }),
  );
  let adaptCalls = 0;
  const eye = { level: new THREE.Texture(), last: 0 };
  const pipeline = createPostProcessing({
    camera,
    scene,
    fxScene,
    skyMask,
    renderer: {},
    createComposer: composerOf,
    getFrame: () => frame,
    eyeAdaptation: {
      eye,
      adaptEye: () => {
        adaptCalls++;
        eye.last = 1;
      },
      eyeMaterials: () => [],
    },
  });
  pipeline.setPost(true, 0, false);
  pipeline.sizePost(64, 32);
  pipeline.post.bloomEvery = 2;
  pipeline.post.eyeEvery = 4;
  const recorder = makeRecorder(new Map());
  let renders = 0;
  const baseRender = recorder.render.bind(recorder);
  recorder.render = s => {
    renders++;
    baseRender(s);
  };
  const [scenePass, bloomPass] = pipeline.post.composer.passes;
  // Frame 0: first draw always runs both eye and bloom
  scenePass.render(recorder);
  const beforeBloom0 = renders;
  bloomPass.render(recorder);
  assert.equal(adaptCalls, 1, 'eye adapts on first frame');
  assert.ok(renders > beforeBloom0, 'bloom draws on first frame');
  // Frame 1: bloom draws on phase 1 (staggered off shadow frame 0), eye skips (phase 2)
  frame = 1;
  scenePass.render(recorder);
  const beforeBloom1 = renders;
  bloomPass.render(recorder);
  assert.equal(adaptCalls, 1, 'eye skips frame 1');
  assert.ok(renders > beforeBloom1, 'bloom redraws on staggered phase 1');
  // Frame 2: bloom skips (phase 1), eye redraws on staggered phase 2
  frame = 2;
  scenePass.render(recorder);
  const beforeBloom2 = renders;
  bloomPass.render(recorder);
  assert.equal(adaptCalls, 2, 'eye adapts on staggered phase 2');
  assert.equal(renders, beforeBloom2, 'bloom skips frame 2');
  // Resize forces bloom to redraw even on an off-phase frame
  frame = 4;
  bloomPass.setSize(32, 16);
  const beforeBloom4 = renders;
  bloomPass.render(recorder);
  assert.ok(renders > beforeBloom4, 'bloom redraws immediately after resize');
  // Frame 6: eye redraws on its next staggered phase (6 % 4 === 2)
  frame = 6;
  scenePass.render(recorder);
  assert.equal(adaptCalls, 3, 'eye adapts again on frame 6');
  // Disabling AO skips the occlusion draw and temporarily zeroes uAO during final pass
  pipeline.post.aoEnabled = false;
  pipeline.post.final.uniforms.uAO.value = 0.8;
  const rendersBeforeNoAO = renders;
  scenePass.render(recorder);
  const rendersNoAO = renders - rendersBeforeNoAO;
  pipeline.post.aoEnabled = true;
  const rendersBeforeAO = renders;
  scenePass.render(recorder);
  assert.ok(rendersNoAO < renders - rendersBeforeAO, 'disabling aoEnabled skips the occlusion draw');
  assert.equal(pipeline.post.final.uniforms.uAO.value, 0.8, 'preserves caller uAO uniform');
  assert.equal(
    pipeline.post.final.uniforms.tBloomWide.value,
    pipeline.post.bloom.wide.texture,
    'final pass reads combined quarter-res wide bloom',
  );
  // When particles are visible while AO is disabled, aoRT still receives a 1-tap depth-only pass (uAO = 0) and skips bilateral blur
  const smoke = new THREE.Mesh();
  smoke.visible = true;
  fxScene.add(smoke);
  pipeline.post.aoEnabled = false;
  const rendersBeforeDepthOnly = renders;
  scenePass.render(recorder);
  assert.equal(pipeline.post.aoMat.uniforms.uAO.value, 0, 'visible particles with aoEnabled=false write linear depth with uAO=0');
  assert.equal(
    renders - rendersBeforeDepthOnly,
    rendersNoAO + 2,
    'depth-only particle pass draws only scene, 1-tap ao depth and particles (no blur passes)',
  );
  fxScene.remove(smoke);
});

test('fastUpscale fuses TAA present and upscaling into one screen pass without upscale targets', () => {
  const { pipeline } = makeChain({ fastUpscale: true }),
    { post } = pipeline;
  pipeline.setPost(true, 0, true);
  post.scale = 0.8;
  pipeline.sizePost(1000, 500);
  assert.deepEqual(pipeline.upscaleTargets(), [null, null], 'fastUpscale with TAA allocates neither low nor full target');
  const toScreen = pipeline.postMaterials().filter(([, target]) => target === null);
  assert.equal(toScreen.length, 2, 'the screen pass of a smaller world and that of a full one are both warmed');
  assert.ok(toScreen[0][0].fragmentShader.includes('texture2D(tSrc, vUv)'), 'the one reads the running picture filtered');
  assert.ok(toScreen[1][0].fragmentShader.includes('texelFetch(tSrc'), 'the other texel by texel');
  const targets = [],
    screenPasses = [];
  const recorder = {
    setRenderTarget(target) {
      targets.push(target);
    },
    render(scene) {
      if (targets.at(-1) === null) screenPasses.push(scene.children[0].material);
    },
  };
  post.final.render(recorder);
  assert.equal(targets.length, 2, 'only TAA final into history + single fused screen pass');
  assert.equal(targets[0], pipeline.temporalAA.historyNow(), 'first pass writes running picture');
  assert.equal(targets[1], null, 'second pass writes directly to screen');
  // Drawn at the screen's size the other one is used, and it was on the list while the world was smaller.
  post.scale = 1;
  pipeline.sizePost(1000, 500);
  post.final.render(recorder);
  assert.deepEqual(
    screenPasses.map(material => toScreen.findIndex(([listed]) => listed === material)),
    [0, 1],
  );
});

test('fastUpscale without TAA allocates a single linear-filtered low target and skips EASU', () => {
  const { pipeline } = makeChain({ fastUpscale: true }),
    { post } = pipeline;
  pipeline.setPost(true, 0, false);
  post.scale = 0.75;
  pipeline.sizePost(800, 600);
  const [low, full] = pipeline.upscaleTargets();
  assert.ok(low, 'low target allocated when TAA is off');
  assert.equal(full, null, 'full target omitted in fastUpscale');
  assert.equal(low.texture.magFilter, THREE.LinearFilter, 'low target uses linear filtering for direct RCAS');
  const targets = [];
  post.final.render({
    setRenderTarget(target) {
      targets.push(target);
    },
    render() {},
  });
  assert.deepEqual(targets, [low, null], 'final renders to low then RCAS directly to screen');
  let released = 0;
  low.addEventListener('dispose', () => released++);
  post.scale = 1;
  pipeline.sizePost(800, 600);
  assert.deepEqual(pipeline.upscaleTargets(), [null, null]);
  assert.equal(released, 1, 'low target disposed at full scale');
});

test('an occlusion that reads a small depth takes the depth down first, and only if the card can', () => {
  const depthOf = (has, width = 640, height = 361) => {
    const { pipeline } = makeChain({ occlusionSmallDepth: true, canFloat: has });
    pipeline.setPost(true, 0, true);
    pipeline.sizePost(width, height);
    return pipeline.post;
  };
  const { smallDepth, aoMat, sceneRT } = depthOf(true),
    depth = smallDepth.uniforms.tDepth.value;
  assert.equal(aoMat.uniforms.tDepth.value, depth);
  assert.deepEqual([depth.image.width, depth.image.height], [320, 181]);
  assert.match(aoMat.fragmentShader, /uFullPx/);
  assert.notEqual(depth, sceneRT.depthTexture);
  const sizes = ({ aoRT, aoBlurRT, rayRT, smallDepth: { uniforms } }) => [
    aoRT.width,
    aoBlurRT.height,
    uniforms.tDepth.value.image.width,
    rayRT.width,
    ...uniforms.uPick.value,
  ];
  assert.deepEqual(sizes(depthOf(true, 2560, 1440)), [1280, 720, 1280, 1280, 2, 0]);
  assert.deepEqual(sizes(depthOf(true, 3840, 2160)), [1280, 720, 1280, 1920, 3, 1], 'a third of a very large picture, and of nothing else');
  const plain = depthOf(false);
  assert.equal(plain.smallDepth, null);
  assert.equal(plain.aoMat.uniforms.tDepth.value, plain.sceneRT.depthTexture);
  assert.doesNotMatch(plain.aoMat.fragmentShader, /uFullPx/);
  assert.equal('uPick' in plain.aoMat.uniforms, false, 'without it the pass is as it was');
});
