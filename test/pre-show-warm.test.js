import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPreShow } from '../rendering/pre-show.js';
import { createShaderWarmup } from '../rendering/shader-warmup.js';
import { createPipelineWarmup } from '../rendering/warm-pipelines.js';

function createMockRenderer() {
  let target = null;
  let face = 0;
  let mip = 0;
  const viewport = new THREE.Vector4(0, 0, 1280, 720);
  const scissor = new THREE.Vector4(0, 0, 1280, 720);
  let scissorTest = false;
  const programs = new Map();
  return {
    renders: [],
    compileAsyncCalls: [],
    shadowMap: { enabled: false, autoUpdate: true, needsUpdate: true },
    autoClear: true,
    info: { programs: [], render: { calls: 0 } },
    properties: { get: material => programs.get(material) ?? {} },
    setProgram(material, program) {
      programs.set(material, { programs: new Map([['p', program]]) });
      if (!this.info.programs.includes(program)) this.info.programs.push(program);
    },
    getRenderTarget: () => target,
    setRenderTarget(next, nextFace = 0, nextMip = 0) {
      target = next;
      face = nextFace;
      mip = nextMip;
    },
    getActiveCubeFace: () => face,
    getActiveMipmapLevel: () => mip,
    getViewport: out => out.copy(viewport),
    setViewport: (x, y, w, h) => (typeof x === 'number' ? viewport.set(x, y, w, h) : viewport.copy(x)),
    getScissor: out => out.copy(scissor),
    setScissor: (x, y, w, h) => (typeof x === 'number' ? scissor.set(x, y, w, h) : scissor.copy(x)),
    getScissorTest: () => scissorTest,
    setScissorTest: v => (scissorTest = v),
    getContext: () => ({ isContextLost: () => false }),
    async compileAsync(scene) {
      this.compileAsyncCalls.push({ scene, target });
    },
    render(scene, camera) {
      const drawn = [];
      scene.traverseVisible(object => {
        if (object.layers.test(camera.layers) && object.isMesh) {
          drawn.push({
            object,
            drawCount: object.geometry.drawRange.count,
            instanceCount: object.geometry.isInstancedBufferGeometry ? object.geometry.instanceCount : null,
          });
        }
      });
      this.renders.push({ scene, target, drawn });
    },
  };
}

test('preShow.warm compiles standalone RawShaderMaterial once and warms its scratch pipeline', async () => {
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const liveTarget = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
  renderer.setRenderTarget(liveTarget);
  const preShow = createPreShow({ renderer, scene, camera, target: () => liveTarget, painted: async () => {} });

  await preShow.warm();
  assert.equal(renderer.compileAsyncCalls.length, 1);
  assert.equal(renderer.renders.length, 1);
  assert.equal(renderer.renders[0].drawn[0].object.material.isRawShaderMaterial, true);
  assert.equal(renderer.getRenderTarget(), liveTarget);

  // A subsequent prepare on an unattached geometry reuses the already-compiled standalone material.
  const geo = new THREE.BoxGeometry(1, 1, 1);
  await preShow.prepare([], { geometries: [geo] });
  assert.equal(renderer.compileAsyncCalls.length, 1, 'standalone material is not compiled a second time');
  geo.dispose();
  liveTarget.dispose();
  preShow.dispose();
});

test('preShow.prepare yields a frame between warming distinct pass targets for one mesh', async () => {
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const liveTarget = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
  const mirrorTarget = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  let yields = 0;
  const preShow = createPreShow({
    renderer,
    scene,
    camera,
    target: () => liveTarget,
    passTargets: () => [mirrorTarget],
    painted: async () => {
      yields++;
    },
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  scene.add(mesh);
  await preShow.prepare(mesh);
  assert.equal(renderer.renders.length, 2, 'warms both targets');
  assert.ok(yields >= 1, `expected frame yield between target warms, got ${yields}`);
  mesh.geometry.dispose();
  mesh.material.dispose();
  liveTarget.dispose();
  mirrorTarget.dispose();
  preShow.dispose();
});

test('warmPipelines flush warms extraScenes InstancedBufferGeometry marked warmWhenEmpty', () => {
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const fxScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.layers.enable(1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  instGeo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial();
  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.layers.set(1);
  mesh.visible = false;
  mesh.userData.warmWhenEmpty = true;
  fxScene.add(mesh);
  renderer.setProgram(mat, { id: 22, isReady: () => true });

  const warm = createPipelineWarmup({ renderer, scene, extraScenes: [fxScene], camera, target: () => null });
  const flushed = warm.flush();
  assert.equal(flushed, 1, 'warms empty extra-scene particle mesh');
  assert.equal(renderer.renders[0].scene, fxScene);
  assert.equal(renderer.renders[0].drawn[0].instanceCount, 1, 'temporarily draws 1 instance');
  assert.equal(instGeo.instanceCount, 0, 'restores instanceCount');
  assert.equal(mesh.visible, false, 'restores visibility');
  warm.dispose();
  instGeo.dispose();
  mat.dispose();
});

test('createShaderWarmup fires onReady when programs finish linking while not deferred', async () => {
  const linked = new Set();
  const infoPrograms = [];
  const mat = new THREE.MeshStandardMaterial();
  const prog = { id: 1, isReady: () => linked.has(prog) };
  const renderer = {
    info: { programs: infoPrograms },
    properties: { get: () => ({ programs: new Map([['p', prog]]) }) },
    compile() {
      infoPrograms.push(prog);
      return [mat];
    },
    getRenderTarget: () => null,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget() {},
  };
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  scene.add(mesh);
  let readyCalls = 0;
  const warmup = createShaderWarmup({
    renderer,
    scene,
    camera: new THREE.PerspectiveCamera(),
    pollIntervalMs: 1,
    deferUse: () => false,
    onReady: () => readyCalls++,
  });
  const done = warmup.compiled(scene);
  linked.add(prog);
  await done;
  assert.equal(readyCalls, 1, 'notifies onReady once newly linked program completes');
  warmup.dispose();
  mesh.geometry.dispose();
  mat.dispose();
});
