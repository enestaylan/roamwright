import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPlanarReflection } from '../rendering/mirrors/planar-reflection.js';
import { createMockRenderer, gridSamples, makeUniforms } from './reflection-mock.js';
import { createWaterCellClipper } from '../rendering/mirrors/water-cell-clip.js';
import { UNSIGNED_HDR_SENTINEL } from '../rendering/gpu/target-format.js';
import { createWakes } from '../rendering/water/wakes.js';
import { createWaterMaterials, partSheet, setPileRow, sheetDepths, waterPlane } from '../rendering/water/water-material.js';
import { landWater, rippledStream, tintedWater } from '../rendering/water/water-variants.js';
import { seaParameters } from '../rendering/water/sea-shaders.js';

test('mirror water cells fully inside, crossing, enclosing or outside the picture', () => {
  const project = createWaterCellClipper(0.05);
  const overhead = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  assert.deepEqual(project(overhead, 0, 0.25, 0.25, 0.5), { x0: 0.25, x1: 0.75, y0: 0.25, y1: 0.75 });
  assert.deepEqual(project(overhead, 0, 0.75, -0.5, 1), { x0: 0.75, x1: 1, y0: -0.5, y1: 0.5 });
  assert.deepEqual(project(overhead, 0, -2, -2, 4), { x0: -1, x1: 1, y0: -1, y1: 1 });
  assert.equal(project(overhead, 0, -4, 0, 1), null);
});

test('the reflection of one plane preserves render state, hidden throttling and debug switch', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 2000);
  camera.position.set(0, 12, 30);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const renderer = createMockRenderer();
  const previousTarget = new THREE.WebGLRenderTarget(64, 64);
  renderer.setRenderTarget(previousTarget, 2, 1);
  const scene = new THREE.Scene();
  const uniforms = makeUniforms(0);

  const pass = createPlanarReflection({
    camera,
    renderer,
    scene,
    drawnSize: () => [1280, 720],
    waterCells: () => [-20, -20, 0, -20],
    cellSize: 20,
    scale: 0.5,
    minSize: 128,
    hiddenInterval: 4,
  });

  pass.renderPlane(uniforms, 0, 1, false, 1);
  assert.equal(pass.mirror.on, true);
  assert.equal(pass.mirror.rt.width, 640);
  assert.equal(pass.mirror.rt.height, 360);
  assert.equal(uniforms.uRefl.value, pass.mirror.rt.texture);
  assert.equal(renderer.getRenderTarget(), previousTarget);
  assert.equal(renderer.getActiveCubeFace(), 2);
  assert.equal(renderer.getActiveMipmapLevel(), 1);
  assert.equal(renderer.shadowMap.autoUpdate, true);

  const countBeforeHidden = renderer.calls.length;
  pass.renderPlane(uniforms, 0, 1, true, 2);
  assert.equal(renderer.calls.length, countBeforeHidden, 'occluded water skips non-interval redraws');
  assert.equal(uniforms.uRefl.value, pass.mirror.rt.texture);

  pass.renderPlane(uniforms, 0, 1, true, 4);
  assert.ok(renderer.calls.length > countBeforeHidden, 'occluded water refreshes on hiddenInterval frames');

  pass.mirror.off = true;
  pass.renderPlane(uniforms, 0, 1, false, 5);
  assert.equal(pass.mirror.on, false);
  assert.equal(uniforms.uReflOn.value, 0);
  assert.equal(uniforms.uRefl.value, null);
  pass.dispose();
  previousTarget.dispose();
});

test('multi-body selection picks visible unoccluded water with 1.4x hysteresis', () => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.25, 3000);
  camera.updateProjectionMatrix();
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const pass = createPlanarReflection({
    camera,
    renderer,
    scene,
    drawnSize: () => [800, 500],
    hysteresis: 1.4,
  });

  const nearUniforms = makeUniforms(2);
  const hiddenBayUniforms = makeUniforms(0);
  const twinUniforms = makeUniforms(4);

  // A broad bay behind a 25 m ridge (`groundAt`) must not steal the mirror from a visible foreground pond.
  pass.registerWater({
    id: 'hidden-bay',
    space: 'land',
    level: 0,
    bounds: { minX: -200, maxX: 200, minZ: -500, maxZ: -150 },
    samplePoints: gridSamples(-160, 160, -420, -180, 40),
    patchArea: 1600,
    uniforms: hiddenBayUniforms,
    groundAt: (_x, z) => (z < -60 && z > -130 ? 25 : -4),
  });

  pass.registerWater({
    id: 'foreground-pond',
    space: 'land',
    level: 2,
    bounds: { minX: -45, maxX: 5, minZ: -70, maxZ: -25 },
    samplePoints: gridSamples(-40, 0, -65, -30, 10),
    patchArea: 100,
    uniforms: nearUniforms,
    groundAt: (_x, z) => (z < -25 && z > -70 ? 0 : 2.5),
  });

  pass.registerWater({
    id: 'east-pond',
    space: 'land',
    level: 4,
    bounds: { minX: 5, maxX: 55, minZ: -70, maxZ: -25 },
    samplePoints: gridSamples(10, 50, -65, -30, 10),
    patchArea: 100,
    uniforms: twinUniforms,
    groundAt: (_x, z) => (z < -25 && z > -70 ? 1 : 4.5),
  });

  camera.position.set(-18, 9, 0);
  camera.lookAt(-18, 2, -48);
  pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(pass.mirror.ownerId, 'foreground-pond');
  assert.ok(nearUniforms.uReflOn.value > 0.9);
  assert.equal(nearUniforms.uReflLevel.value, 2);
  assert.equal(hiddenBayUniforms.uReflOn.value, 0);
  assert.equal(hiddenBayUniforms.uRefl.value, null);
  assert.equal(twinUniforms.uReflOn.value, 0);

  // Move slightly right of centre so east-pond has ~1.15x coverage (< 1.4x hysteresis): foreground-pond keeps ownership.
  camera.position.set(6, 11, 12);
  camera.lookAt(6, 3, -48);
  pass.renderMirror({ activeSpace: 'land', frame: 2 });
  assert.equal(pass.mirror.ownerId, 'foreground-pond');

  // Aim directly at east-pond so its coverage far exceeds 1.4x: ownership hands over cleanly.
  camera.position.set(30, 9, -5);
  camera.lookAt(30, 4, -48);
  pass.renderMirror({ activeSpace: 'land', frame: 3 });
  assert.equal(pass.mirror.ownerId, 'east-pond');
  assert.equal(nearUniforms.uReflOn.value, 0);
  assert.equal(nearUniforms.uRefl.value, null);
  assert.ok(twinUniforms.uReflOn.value > 0.9);
  assert.equal(twinUniforms.uReflLevel.value, 4);

  pass.dispose();
});

test('scene mode locks owner between cuts, reflects layer 1 and fxScene, hides water materials, and restores aroundRender', () => {
  const camera = new THREE.PerspectiveCamera(55, 1.5, 0.25, 2000);
  camera.updateProjectionMatrix();
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const fxScene = new THREE.Scene();
  const particles = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  particles.layers.set(1);
  fxScene.add(particles);

  const waterSurfaceMaterial = new THREE.MeshBasicMaterial();
  let mistFloor = 6;
  const seenHeights = [];

  const pass = createPlanarReflection({
    camera,
    renderer,
    scene,
    fxScene,
    drawnSize: () => [640, 360],
    hideMaterials: [waterSurfaceMaterial],
    aroundRender(heightAboveWater, renderFn) {
      seenHeights.push(heightAboveWater);
      mistFloor = 6 - 0.8 * heightAboveWater;
      try {
        assert.equal(waterSurfaceMaterial.visible, false, 'water material is hidden during mirror render');
        renderFn();
      } finally {
        mistFloor = 6;
      }
    },
  });

  const fordUniforms = makeUniforms(6);
  const harbourUniforms = makeUniforms(0.5);

  pass.registerWater({
    id: 'ford',
    space: 'world',
    level: 6,
    bounds: { minX: -20, maxX: 20, minZ: -40, maxZ: -10 },
    samplePoints: gridSamples(-15, 15, -35, -15, 5),
    patchArea: 25,
    uniforms: fordUniforms,
  });

  pass.registerWater({
    id: 'harbour',
    space: 'world',
    level: 0.5,
    bounds: { minX: 180, maxX: 260, minZ: -60, maxZ: 20 },
    samplePoints: gridSamples(190, 250, -50, 10, 10),
    patchArea: 100,
    uniforms: harbourUniforms,
  });

  // Opening cut at the ford (`allowSwitch: true`).
  camera.position.set(0, 16, 5);
  camera.lookAt(0, 6, -25);
  renderer.calls.length = 0;
  pass.renderMirror({
    activeSpace: 'world',
    skipLowGroundFade: true,
    boostPriority: true,
    reflectExtraLayer: true,
    reflectFx: true,
    allowSwitch: true,
    frame: 1,
  });

  assert.equal(pass.mirror.ownerId, 'ford');
  assert.equal(mistFloor, 6, 'mist floor restored after mirror pass');
  assert.equal(waterSurfaceMaterial.visible, true, 'water material visibility restored after mirror pass');
  assert.ok(Math.abs(seenHeights[0] - 10) < 1e-6);

  const renderCalls = renderer.calls.filter(c => c.kind === 'render');
  assert.equal(renderCalls.length, 2, 'renders both main scene and fxScene when reflectFx is set');
  assert.equal(renderCalls[0].scene, scene);
  assert.equal(renderCalls[0].layersMask & 3, 3, 'reflection camera includes layer 0 and extraLayer when reflectExtraLayer is set');
  assert.equal(renderCalls[1].scene, fxScene);
  assert.equal(pass.mirror.cam.layers.mask, 1, 'reflection camera layer mask restored after pass');

  // Mid-shot camera move (`allowSwitch: false`) toward harbour: ownership stays locked to ford until a cut.
  camera.position.set(220, 12, 35);
  camera.lookAt(220, 0.5, -20);
  pass.renderMirror({
    activeSpace: 'world',
    skipLowGroundFade: true,
    boostPriority: true,
    reflectExtraLayer: true,
    reflectFx: true,
    allowSwitch: false,
    frame: 2,
  });
  assert.equal(pass.mirror.ownerId, 'ford', 'owner does not switch mid-shot without a cut');

  // Camera cut (`allowSwitch: true`) onto harbour: switches cleanly to harbour.
  pass.renderMirror({
    activeSpace: 'world',
    skipLowGroundFade: true,
    boostPriority: true,
    reflectExtraLayer: true,
    reflectFx: true,
    allowSwitch: true,
    frame: 3,
  });
  assert.equal(pass.mirror.ownerId, 'harbour', 'owner switches on camera cut');
  assert.ok(harbourUniforms.uReflOn.value > 0.9);
  assert.equal(fordUniforms.uReflOn.value, 0);

  pass.dispose();
});

test('water materials include LEAN roughness, two-lobe glitter, Beer-Lambert body, 4-tap smear and variant tracking', () => {
  const wakes = createWakes({ slots: 2 });
  const rect = new THREE.Vector4(0.5, 0.5, 0.01, 0.01);
  const pars = seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1.5, moleWidth: 6 });
  const { waterMat, streamMat, waterMaterials } = createWaterMaterials({ depthRect: rect, level: 3, seaParameters: pars, wakes });

  const frag = waterMat.fragmentShader;
  assert.match(frag, /ROUGH2_FLOOR/, 'includes LEAN/Toksvig roughness floor');
  assert.match(frag, /WATER_F0\s*=\s*0\.068/, 'uses Fresnel f0 = 0.068');
  assert.match(frag, /sunCore[\s\S]*sunSkirt/, 'computes two-lobe Gaussian sun glitter');
  assert.match(frag, /bedTransmittance\s*=\s*exp\(/, 'models Beer-Lambert per-channel absorption');
  assert.match(frag, /accumulateReflTap[\s\S]*accumulateReflTap/, 'samples planar reflection with 4-tap vertical smear');
  assert.match(
    frag,
    /sumWeight \+= weight \* covered/,
    'weights taps by their coverage of the mirror texture instead of stretching its border',
  );
  assert.match(frag, /reflWeight \* reflValid/, 'falls back to the analytic sky by the share of taps outside the mirror picture');
  assert.match(frag, /bankBand/, 'blends noisy dark far-bank band on grazing sky reflection');

  const depth = new THREE.DataTexture(new Uint8Array([200, 120, 40, 255]), 1, 1);
  const land = landWater(waterMat, depth, rect, 1.25);
  const tinted = tintedWater(land.open, [1.2, 1.8, 1.4]);
  const riffled = rippledStream(land.stream, { speed: 1.5, rapidSpeed: 3.0 });

  assert.equal(land.open.uniforms.uTime, waterMat.uniforms.uTime, 'shares clock uniform');
  assert.notEqual(land.open.uniforms.uReflOn, waterMat.uniforms.uReflOn, 'isolates reflection ownership uniform per land');
  assert.equal(tinted.uniforms.uReflOn, land.open.uniforms.uReflOn, 'tinted lake shares land reflection uniforms gated by uReflLevel');
  assert.equal(land.open.uniforms.uReflLevel.value, 1.25);
  assert.equal(waterMaterials.length, 6, 'tracks base, land and specialized water materials for mirror hiding');
  assert.ok(waterMaterials.includes(tinted) && waterMaterials.includes(riffled));
});

test('optional inland turbidity leaves clear water byte-identical and hides the bed with little sky reflection', () => {
  const wakes = createWakes({ slots: 1 }),
    rect = new THREE.Vector4(0.5, 0.5, 0.01, 0.01),
    pars = seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1.5, moleWidth: 6 });
  const { waterMat } = createWaterMaterials({ depthRect: rect, level: 0, seaParameters: pars, wakes }),
    clear = tintedWater(waterMat, [1, 1, 1]),
    turbid = tintedWater(waterMat, [14, 1.9, 0.45], { absorption: 18, reflection: 0.12, opaqueDepth: 0.18, clearEdge: 0.025 });

  assert.equal(clear.fragmentShader, waterMat.fragmentShader, 'an unturbid variant keeps the exact source shader');
  assert.equal(clear.uniforms.uTurbidity, undefined);
  assert.deepEqual(turbid.uniforms.uTurbidity.value.toArray(), [18, 0.12, 0.18, 0.025]);
  assert.match(turbid.fragmentShader, /uniform vec4 uTurbidity/);
  assert.match(turbid.fragmentShader, /opticalPath \*= mix\(1\.0, uTurbidity\.x, smoothstep\(uTurbidity\.w, uTurbidity\.z, waterline\)\)/);
  assert.match(turbid.fragmentShader, /pow\(1\.0 - NoV, 5\.0\) \* uTurbidity\.y/);
  assert.match(turbid.fragmentShader, /opacity = max\(opacity, smoothstep\(uTurbidity\.w, uTurbidity\.z, waterline\)\)/);
  assert.notEqual(turbid.customProgramCacheKey(), clear.customProgramCacheKey(), 'turbid and clear programs cannot share a cache entry');
  const muddy = tintedWater(waterMat, [10, 2, 0.5], { absorption: 8, reflection: 0.3, opaqueDepth: 0.4, clearEdge: 0.05 });
  assert.equal(muddy.customProgramCacheKey(), turbid.customProgramCacheKey(), 'turbid variants share one compiled program via uniforms');
  const minified = waterMat.clone();
  minified.fragmentShader = waterMat.fragmentShader.replaceAll('0.28', '.28');
  assert.doesNotThrow(
    () => tintedWater(minified, [1, 1, 1], { opaqueDepth: 0.18, clearEdge: 0.025 }),
    'accepts shortened zero literals in shipped shaders',
  );
  assert.throws(() => tintedWater(waterMat, [1, 1, 1], { opaqueDepth: 0.1, clearEdge: 0.1 }), RangeError);
});

test('the mirror masks its picture to the visible water cells and cuts a near cell to what the camera sees', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 3000);
  camera.position.set(0, 30, 0);
  camera.lookAt(0, 0, -200);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const uniforms = makeUniforms(0);
  // One cell far ahead, and one beside the camera of which only a corner can be in the picture.
  const pass = createPlanarReflection({
    camera,
    renderer,
    scene,
    drawnSize: () => [1280, 720],
    waterCells: () => [-20, -420, 30, -60],
    cellSize: 40,
  });
  const mask = scene.children.find(child => child.name === 'mirror water mask');
  assert.ok(mask, 'the mask stands in the scene');
  assert.equal(mask.visible, false, 'and is hidden outside the mirror pass');
  assert.equal(mask.layers.test(camera.layers), false, 'the eye never draws it');

  let seenDuringPass = null;
  const render = renderer.render;
  renderer.render = (renderedScene, renderedCamera) => {
    seenDuringPass = {
      visible: mask.visible,
      seenByMirror: mask.layers.test(renderedCamera.layers),
      vertices: mask.geometry.drawRange.count,
      first: Array.from(mask.geometry.attributes.position.array.slice(0, 18)),
    };
    render(renderedScene, renderedCamera);
  };
  pass.renderPlane(uniforms, 0, 1, false, 1);
  assert.equal(seenDuringPass.visible && seenDuringPass.seenByMirror, true, 'the mirror camera draws the mask');
  assert.equal(seenDuringPass.vertices, 6 * 3, 'the whole part at the nearest depth, then a rectangle for each of the two cells');
  assert.deepEqual(
    seenDuringPass.first.filter((_, i) => i % 3 === 2),
    [-1, -1, -1, -1, -1, -1],
    'the first rectangle shuts the part',
  );
  assert.equal(mask.visible, false, 'hidden again after the pass');
  assert.equal(pass.mirror.cam.layers.mask, 1, 'and the mirror camera has its own layers back');

  // The far cell lies in the upper half of the picture; only the near cell's cut corner reaches below it. Had the near
  // cell's corners outside the picture counted, the part would run to the bottom edge.
  const { scissor, width, height } = { scissor: pass.mirror.rt.scissor, width: pass.mirror.rt.width, height: pass.mirror.rt.height };
  assert.ok(pass.mirror.rt.scissorTest, 'the pass is fitted to a part');
  assert.ok(scissor.y > 0 || scissor.w < height, 'the part is smaller than the picture');
  const rounded = value => +value.toFixed(6);
  assert.deepEqual(
    uniforms.uReflPart.value.toArray().map(rounded),
    [scissor.x / width, scissor.y / height, (scissor.x + scissor.z) / width, (scissor.y + scissor.w) / height].map(rounded),
    'water receives the valid mirror rectangle in UV coordinates',
  );
  pass.dispose();
  assert.equal(scene.children.includes(mask), false, 'dispose takes the mask out of the scene');
});

test('rows of piles are written into the water shader only when asked for, with their own numbers', () => {
  const wakes = createWakes({ slots: 1 });
  const rect = new THREE.Vector4(0.5, 0.5, 0.01, 0.01);
  const pars = seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1.5, moleWidth: 6 });
  const plain = createWaterMaterials({ depthRect: rect, level: 0, seaParameters: pars, wakes }).waterMat;
  assert.doesNotMatch(plain.fragmentShader, /uPileRows|pileRipples/, 'no rows, no loop');
  assert.equal(plain.uniforms.uPileRows, undefined);

  const pileRows = {
    rows: 2,
    along: [-5, 30],
    halfWidth: 7,
    firstPile: 2,
    pitch: 4.5,
    pairs: 7,
    gap: 1.25,
    pileRange: 2.5,
    spots: [{ along: 10, across: -2, stretch: [0.5, 1], range: 3, phase: 0.7 }],
  };
  const { waterMat, streamMat } = createWaterMaterials({ depthRect: rect, level: 0, seaParameters: pars, wakes, pileRows });
  const frag = waterMat.fragmentShader;
  assert.match(frag, /uniform vec4 uPileRows\[2\], uDepthR, uReflPart;/);
  assert.match(frag, /for \(int i = 0; i < 2; i\+\+\)/);
  assert.match(frag, /abs\(q\.y\) > 7\.0 \|\| q\.x < -5\.0 \|\| q\.x > 30\.0/);
  assert.match(frag, /floor\(\(q\.x - 2\.0\) \/ 4\.5 \+ 0\.5\), 0\.0, 6\.0\)/, 'the last pair is pairs - 1');
  assert.match(frag, /sign\(q\.y\) \* 1\.25\), vec2\(1\.0\), 2\.5, pile\)/);
  assert.match(
    frag,
    /ripple\(q - vec2\(10\.0, -pileRow\.z \* 2\.0\), vec2\(0\.5, 1\.0\), 3\.0, 0\.7\)/,
    'a spot across is mirrored by the side',
  );
  assert.match(frag, /dist < 160\.0/, 'the default reach');
  assert.equal(waterMat.uniforms.uPileRows.value.length, 2);
  assert.equal(streamMat.uniforms.uPileRows.value.length, 2, 'the stream ribbon is a copy of the same program');

  setPileRow(waterMat, 1, { x: 12, z: -4, side: -1, heading: 0.5 });
  assert.deepEqual(waterMat.uniforms.uPileRows.value[1].toArray(), [12, -4, -1, 10.5]);
  assert.deepEqual(waterMat.uniforms.uPileRows.value[0].toArray(), [0, 0, 0, 1], 'an unplaced row stands at the origin');
});

test("a sea's shelter and water colour are written from the caller's figures", () => {
  const wakes = createWakes({ slots: 1 });
  const rect = new THREE.Vector4(0.5, 0.5, 0.01, 0.01);
  const plain = seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1.5, moleWidth: 6 });
  assert.match(plain, /rMax = M\.z \+ 240\.0;/, 'the default shelter');
  const pars = seaParameters({
    moleCount: 2,
    quayCount: 3,
    moleReach: 1.2,
    moleWidth: 8,
    shelter: { reach: 90, among: 40, behind: 0.5 },
  });
  assert.match(pars, /uMole\[2\], uMoleF\[2\], uQuay\[3\]/);
  assert.match(pars, /rMax = M\.z \+ 90\.0;/);
  assert.match(pars, /smoothstep\(M\.z \+ 90\.0, M\.z \+ 40\.0, r\)/);
  assert.match(pars, /mix\(1\.0, 0\.5, smoothstep\(0\.0, 0\.1, pastMouth\)\)/, 'what is not given keeps its default');
  assert.match(
    pars,
    /length\(vec2\(r - M\.z, max\(-pastMouth, 0\.0\) \* r\)\) - 4\.0/,
    'half the wall, and over the mouth the way to the end of it',
  );

  const seaWater = { absorption: [0.3, 0.1, 0.05], shallow: [0.02, 0.1, 0.2], surf: [0.2, 0.2, 0.2] };
  const { waterMat } = createWaterMaterials({ depthRect: rect, level: 0, seaParameters: pars, wakes, seaWater });
  const frag = waterMat.fragmentShader;
  assert.match(frag, /seaTransmittance = exp\(-vec3\(0\.3, 0\.1, 0\.05\) \* opticalPath\)/);
  assert.match(frag, /mix\(uDeep, vec3\(0\.02, 0\.1, 0\.2\) \* uLum, seaTransmittance\)/);
  assert.match(frag, /vec3\(0\.2, 0\.2, 0\.2\) \* uLum, surf \* 0\.45\)/);
  assert.match(frag, /1\.0 - dot\(seaTransmittance, vec3\(0\.2, 0\.5, 0\.3\)\)/, 'the opacity reuses seaTransmittance');
});

test('planar reflection matches a supplied scene target format and picks an unsigned HDR clear sentinel', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 2000);
  camera.position.set(0, 12, 30);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const sceneRT = new THREE.WebGLRenderTarget(128, 72, { type: THREE.HalfFloatType, format: THREE.RGBFormat });
  sceneRT.texture.internalFormat = 'R11F_G11F_B10F';
  sceneRT.depthTexture = new THREE.DepthTexture(128, 72);
  sceneRT.depthTexture.type = THREE.UnsignedIntType;

  let activeSceneTarget = sceneRT;
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const uniforms = makeUniforms(0);
  const pass = createPlanarReflection({
    camera,
    renderer,
    scene,
    drawnSize: () => [640, 360],
    waterCells: () => [-20, -20, 0, -20],
    cellSize: 20,
    minSize: 64,
    matchTarget: () => activeSceneTarget,
  });

  pass.renderPlane(uniforms, 0, 1, false, 1);
  assert.equal(pass.mirror.rt.texture.internalFormat, 'R11F_G11F_B10F');
  assert.ok(pass.mirror.rt.depthTexture instanceof THREE.DepthTexture);
  assert.equal(pass.mirror.rt.depthTexture.type, THREE.UnsignedIntType);
  const firstClear = renderer.calls.find(c => c.kind === 'clear');
  assert.equal(firstClear.r, UNSIGNED_HDR_SENTINEL, 'unsigned HDR mirror clears to positive finite sentinel');

  // Switching matchTarget back to null recreates the signed RGBA16F fallback and restores negative sentinel.
  const previousRt = pass.mirror.rt;
  activeSceneTarget = null;
  renderer.calls.length = 0;
  pass.renderPlane(uniforms, 0, 1, true, 2);
  assert.notEqual(pass.mirror.rt, previousRt);
  assert.equal(pass.mirror.rt.texture.internalFormat, null);
  assert.equal(pass.mirror.rt.depthTexture, null);
  const secondClear = renderer.calls.find(c => c.kind === 'clear');
  assert.equal(secondClear.r, -1, 'signed mirror clears to negative sentinel');

  pass.dispose();
  sceneRT.dispose();
});

test('cloning water materials with a live render-target texture warns nothing and preserves the texture', () => {
  const wakes = createWakes({ slots: 1 });
  const rect = new THREE.Vector4(0.5, 0.5, 0.01, 0.01);
  const pars = seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1.5, moleWidth: 6 });
  const target = new THREE.WebGLRenderTarget(8, 8);
  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const { waterMat, streamMat } = createWaterMaterials({
      depthRect: rect,
      level: 0,
      seaParameters: pars,
      wakes,
      cloudUniforms: { uCloudField: { value: target.texture } },
    });
    assert.equal(streamMat.uniforms.uCloudField, waterMat.uniforms.uCloudField, 'stream shares render-target cloud uniform');

    waterMat.uniforms.uRefl.value = target.texture;
    const depth = new THREE.DataTexture(new Uint8Array([200, 120, 40, 255]), 1, 1);
    const land = landWater(waterMat, depth, rect, 1.5);
    const tinted = tintedWater(waterMat, [0.9, 1.0, 0.8]);
    const riffled = rippledStream(waterMat, { speed: 1.2, rapidSpeed: 2.4 });

    assert.deepEqual(warnings, [], 'no UniformsUtils render-target clone warnings');
    assert.equal(waterMat.uniforms.uRefl.value, target.texture, 'source reflection texture stays attached');
    assert.equal(land.open.uniforms.uRefl.value, null, 'land open water starts with its own null reflection uniform');
    assert.equal(land.stream.uniforms.uRefl.value, null, 'land stream starts with its own null reflection uniform');
    assert.equal(tinted.uniforms.uRefl, waterMat.uniforms.uRefl, 'tinted variant shares the live reflection uniform');
    assert.equal(riffled.uniforms.uRefl, waterMat.uniforms.uRefl, 'riffled variant shares the live reflection uniform');
    assert.notEqual(tinted.uniforms.uTint, waterMat.uniforms.uTint, 'tinted variant keeps its own tint uniform');
  } finally {
    console.warn = origWarn;
    target.dispose();
  }
});

test('waterPlane, partSheet, and sheetDepths strip unused normal attributes to avoid HAS_NORMAL shader duplicates', () => {
  const plane = waterPlane(100, 100, 2, 2);
  assert.equal(plane.attributes.normal, undefined);
  const partial = partSheet(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), () => 1);
  assert.equal(partial.attributes.normal, undefined);
  assert.ok(partial.attributes.aBank);
  const deep = sheetDepths(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), () => 4);
  assert.equal(deep.attributes.normal, undefined);
  assert.ok(deep.attributes.aBank);
});

test('of two waters equally in view, the one a world ranks higher for its scenes owns the mirror when the ranking is asked for', () => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.25, 3000);
  camera.updateProjectionMatrix();
  const renderer = createMockRenderer();
  const pass = createPlanarReflection({ camera, renderer, scene: new THREE.Scene(), drawnSize: () => [800, 500] });
  const west = makeUniforms(1),
    east = makeUniforms(2);
  const pond = (id, x0, x1, uniforms, scenePriority) =>
    pass.registerWater({
      id,
      space: 'land',
      level: 0,
      bounds: { minX: x0, maxX: x1, minZ: -70, maxZ: -25 },
      samplePoints: gridSamples(x0 + 5, x1 - 5, -65, -30, 10),
      patchArea: 100,
      uniforms,
      groundAt: () => 0,
      scenePriority,
    });
  pond('west-pond', -50, -5, west, 1);
  pond('east-pond', 5, 50, east, 2);
  camera.position.set(0, 11, 12);
  camera.lookAt(0, 3, -48);
  pass.renderMirror({ activeSpace: 'land', frame: 2 });
  const first = pass.mirror.ownerId;
  assert.ok(first === 'west-pond' || first === 'east-pond');
  pass.renderMirror({ activeSpace: 'land', frame: 3, boostPriority: true, allowSwitch: true });
  assert.equal(pass.mirror.ownerId, 'east-pond', 'the water ranked twice as high for its scenes takes the mirror');
  pass.dispose();
});

test('planar reflection hides depth-only prepass meshes and culls dynamic mirrorBounds outside the water mask', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 2000);
  camera.position.set(0, 12, 30);
  camera.lookAt(0, 0, -40);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const seenDuringRender = {};
  const renderer = createMockRenderer();
  const origRender = renderer.render.bind(renderer);
  const scene = new THREE.Scene();

  const depthPrepass = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
  depthPrepass.frustumCulled = false;

  const offMaskBatch = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
  offMaskBatch.frustumCulled = false;
  offMaskBatch.userData.mirrorBounds = new THREE.Sphere(new THREE.Vector3(200, 10, -40), 5);

  const onMaskBatch = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
  onMaskBatch.frustumCulled = false;
  onMaskBatch.userData.mirrorBounds = new THREE.Sphere(new THREE.Vector3(0, 2, -40), 8);

  const unboundedBatch = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
  unboundedBatch.frustumCulled = false;
  unboundedBatch.userData.mirrorBounds = new THREE.Sphere(new THREE.Vector3(200, 10, -40), -1);

  scene.add(depthPrepass, offMaskBatch, onMaskBatch, unboundedBatch);

  renderer.render = (sc, cam) => {
    seenDuringRender.depthPrepass = depthPrepass.visible;
    seenDuringRender.offMaskBatch = offMaskBatch.visible;
    seenDuringRender.onMaskBatch = onMaskBatch.visible;
    seenDuringRender.unboundedBatch = unboundedBatch.visible;
    return origRender(sc, cam);
  };

  const uniforms = makeUniforms(0);
  const pass = createPlanarReflection({
    camera,
    renderer,
    scene,
    drawnSize: () => [1280, 720],
    waterCells: () => [-10, -50, 0, -50],
    cellSize: 10,
    scale: 0.5,
  });

  pass.renderPlane(uniforms, 0, 1, false, 1);

  assert.equal(seenDuringRender.depthPrepass, false, 'depth-only prepass is hidden during the mirror pass');
  assert.equal(seenDuringRender.offMaskBatch, false, 'dynamic batch outside water mask is culled during the mirror pass');
  assert.equal(seenDuringRender.onMaskBatch, true, 'dynamic batch overlapping water mask stays visible');
  assert.equal(seenDuringRender.unboundedBatch, true, 'dynamic batch with negative mirrorBounds radius is not culled');

  assert.equal(depthPrepass.visible, true, 'depth-only prepass visibility is restored after mirror pass');
  assert.equal(offMaskBatch.visible, true, 'culled dynamic batch visibility is restored after mirror pass');
  pass.dispose();
});

test('cell-masked planar reflection sets uReflMaxDist and water shader blends depth alpha past the sheet edge', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 4000);
  camera.position.set(0, 20, 40);
  camera.lookAt(0, 0, -200);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const uniforms = { ...makeUniforms(0), uReflMaxDist: { value: 0 } };
  const pass = createPlanarReflection({
    camera,
    renderer,
    scene,
    drawnSize: () => [1280, 720],
    maxCellDistance: 2600,
  });
  pass.registerWater({
    id: 'sea',
    space: 'land',
    level: 0,
    bounds: { minX: -200, maxX: 200, minZ: -300, maxZ: 50 },
    samplePoints: gridSamples(-120, 120, -240, 0, 40),
    patchArea: 1600,
    waterCells: new Float32Array([-80, -160, 0, -160, -80, -80, 0, -80]),
    cellSize: 80,
    uniforms,
  });

  pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(uniforms.uReflMaxDist.value, 2600, 'cell-masked body exports maxCellDistance for smooth reflection fade');

  const wakes = createWakes();
  const { waterMat } = createWaterMaterials({
    depthRect: new THREE.Vector4(0.5, 0.5, 0.001, 0.001),
    level: 0,
    seaParameters: seaParameters({ moleCount: 1, quayCount: 1, moleReach: 1.5, moleWidth: 6 }),
    wakes,
  });
  assert.equal(waterMat.uniforms.uReflMaxDist.value, 0, 'water material defaults uReflMaxDist to 0 (no extra distance fade)');
  assert.match(waterMat.fragmentShader, /uReflMaxDist/, 'fragment shader reads uReflMaxDist');
  assert.match(waterMat.fragmentShader, /bed4\.a = mix\(bed4\.a, 1\.0, pastEdge\)/, 'sea mask fades to open water past depth map edge');
  pass.dispose();
  waterMat.dispose();
});
