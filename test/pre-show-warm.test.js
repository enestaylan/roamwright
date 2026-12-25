import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { createCrowdLifecycle } from '../rendering/people/crowd-lifecycle.js';
import { herdRunStills } from '../rendering/animals/herd-run-stills.js';
import { createPortraitStudio } from '../rendering/pages/portrait-studio.js';
import { createPreShow } from '../rendering/loading/pre-show.js';
import { createShaderWarmup } from '../rendering/loading/shader-warmup.js';
import { createPipelineWarmup } from '../rendering/loading/warm-pipelines.js';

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

test('preShow.prepare passes over a shape whose owner frees it while the queue waits', async () => {
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const liveTarget = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
  const [kept, freed, last] = [1, 2, 3].map(size => new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial()));
  const painted = async () => {
    freed.geometry.deleteAttribute('position');
    freed.geometry.setIndex(null);
  };
  const preShow = createPreShow({ renderer, scene, camera: new THREE.PerspectiveCamera(), target: () => liveTarget, painted });
  scene.add(kept, freed, last);
  await preShow.prepare([kept, freed, last], { meshesPerFrame: 1 });
  const drawn = new Set(
    renderer.renders.flatMap(render => render.drawn.filter(({ drawCount }) => drawCount === 3).map(({ object }) => object)),
  );
  assert.ok(drawn.has(kept) && drawn.has(last) && !drawn.has(freed));
});

test('preShow.warm overlaps compileAsync and waits for beforeDraw before issuing the scratch draw', async () => {
  const renderer = createMockRenderer();
  let releaseBeforeDraw;
  const beforeDraw = new Promise(resolve => {
    releaseBeforeDraw = resolve;
  });
  const preShow = createPreShow({
    renderer,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    target: () => null,
    painted: async () => {},
  });

  const pending = preShow.warm(undefined, { beforeDraw });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(renderer.compileAsyncCalls.length, 1, 'compileAsync starts immediately before beforeDraw resolves');
  assert.equal(renderer.renders.length, 0, 'scratch draw waits until beforeDraw resolves');
  releaseBeforeDraw();
  await pending;
  assert.equal(renderer.renders.length, 1, 'scratch draw runs once beforeDraw resolves');
  preShow.dispose();
});

test('preShow.warm compileOnly compiles asynchronously without drawing until warm() runs later', async () => {
  const renderer = createMockRenderer();
  const preShow = createPreShow({
    renderer,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    target: () => null,
    painted: async () => {},
  });

  await preShow.warm(undefined, { compileOnly: true });
  assert.equal(renderer.compileAsyncCalls.length, 1, 'compileOnly runs compileAsync');
  assert.equal(renderer.renders.length, 0, 'compileOnly skips the scratch draw');

  await preShow.warm();
  assert.equal(renderer.compileAsyncCalls.length, 1, 'second warm reuses compiled standalone material');
  assert.equal(renderer.renders.length, 1, 'second warm executes the scratch draw once');

  await preShow.warm();
  assert.equal(renderer.renders.length, 1, 'repeated warm calls do not re-draw');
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

test('createPreShow warms empty InstancedMesh marked warmWhenEmpty and restores count to 0', async () => {
  const renderer = createMockRenderer();
  let drawnCount = -1;
  const origRender = renderer.render.bind(renderer);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial(), 4);
  inst.count = 0;
  inst.userData.warmWhenEmpty = true;
  renderer.render = (scene, camera) => {
    origRender(scene, camera);
    scene.traverse(o => {
      if (o === inst) drawnCount = o.count;
    });
  };
  const scene = new THREE.Scene();
  const liveTarget = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  const preShow = createPreShow({
    renderer,
    scene,
    camera: new THREE.PerspectiveCamera(),
    target: () => liveTarget,
    painted: async () => {},
  });
  const root = new THREE.Group();
  root.add(inst);
  scene.add(root);
  await preShow.prepare(root);
  assert.equal(drawnCount, 1, 'temporarily lifts empty warmWhenEmpty InstancedMesh count to 1 during pre-show upload');
  assert.equal(inst.count, 0, 'restores count to 0 after upload');
  preShow.dispose();
  liveTarget.dispose();
  inst.geometry.dispose();
  inst.material.dispose();
});

test('a detached root lent to the scene is warmed with its own material, hidden, and handed back as it was', async () => {
  const renderer = createMockRenderer();
  const scene = new THREE.Scene();
  const liveTarget = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  const preShow = createPreShow({
    renderer,
    scene,
    camera: new THREE.PerspectiveCamera(),
    target: () => liveTarget,
    painted: async () => {},
  });
  const home = new THREE.Group();
  scene.add(home);
  const late = new THREE.Group(),
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  late.add(mesh);
  let seenHidden = null;
  const render = renderer.render.bind(renderer);
  renderer.render = (s, c) => {
    seenHidden ??= late.parent === home;
    render(s, c);
  };
  await preShow.prepare(late, { lendTo: home });
  assert.equal(seenHidden, true, 'lent to the group it will join while it is warmed');
  assert.ok(
    renderer.renders.some(r => r.drawn.some(d => d.object === mesh)),
    'its own mesh drawn into the scratch target: its native pipeline is built before it is shown',
  );
  assert.equal(late.parent, null, 'taken out again');
  assert.equal(late.visible, true, 'its visibility as it was');

  const other = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  renderer.renders.length = 0;
  await preShow.prepare(other);
  assert.ok(!renderer.renders.some(r => r.drawn.some(d => d.object === other)), 'not lent: only its buffers go to the card');
  preShow.dispose();
  liveTarget.dispose();
});

test('createPortraitStudio matchScene mirrors world lights/fog/env and getCachedAsync restores actor before awaiting', async () => {
  const worldScene = new THREE.Scene();
  worldScene.fog = new THREE.FogExp2(0x8899aa, 0.002);
  const fakeEnv = new THREE.Texture();
  worldScene.environment = fakeEnv;
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  const glow = new THREE.DirectionalLight(0xff7733, 0);
  const farSun = new THREE.DirectionalLight(0x000000, 0);
  farSun.castShadow = true;
  const hemi = new THREE.HemisphereLight(0xaabbcc, 0x332211, 1);
  const pt = new THREE.PointLight(0xffaa66, 1, 12);
  pt.castShadow = true;
  const sp = new THREE.SpotLight(0x99aaff, 0, 20);
  worldScene.add(sun, glow, farSun, hemi, pt, sp);

  let resolveCompile;
  const read = Promise.withResolvers();
  const started = Promise.withResolvers();
  let capturedStudioScene = null;
  let target = null;
  const clearColor = new THREE.Color();
  let clearAlpha = 1;
  const renderer = {
    shadowMap: { enabled: true, autoUpdate: true, needsUpdate: true },
    getRenderTarget: () => target,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget(t) {
      target = t;
    },
    getClearColor: out => out.copy(clearColor),
    getClearAlpha: () => clearAlpha,
    setClearColor(c, a = 1) {
      clearColor.set(c);
      clearAlpha = a;
    },
    clear() {},
    compileAsync(sc) {
      capturedStudioScene = sc;
      return new Promise(r => {
        resolveCompile = r;
      });
    },
    render(sc) {
      capturedStudioScene = sc;
      sc.traverse(o => {
        if (o.isLight && o.castShadow && o.shadow && !o.shadow.map) o.shadow.map = { dispose() {} };
      });
    },
    readRenderTargetPixelsAsync(t, _x, _y, _w, _h, out) {
      started.resolve({ t, target, out });
      return read.promise;
    },
  };

  const actorParent = new THREE.Group();
  const group = new THREE.Group();
  const head = new THREE.Object3D();
  group.add(head);
  actorParent.add(group);
  const actor = { group, head };

  const fakeHost = {
    FileReader: class {
      readAsDataURL(blob) {
        this.result = 'data:' + blob.type + ';base64,ok';
        this.onload();
      }
    },
    document: {
      createElement() {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
            putImageData() {},
            createRadialGradient: () => ({ addColorStop() {} }),
            fillRect() {},
            drawImage() {},
          }),
          toBlob: (done, type) => done({ type }),
        };
      },
    },
  };

  const studio = createPortraitStudio({ renderer, matchScene: worldScene, size: 8, host: fakeHost });
  const pending = studio.getCachedAsync('npc', actor);
  assert.equal(actor.group.parent, actorParent, 'restores actor to world parent before awaiting compileAsync');
  assert.ok(capturedStudioScene, 'mounted studio scene for async compile');
  assert.equal(capturedStudioScene.fog?.isFogExp2, true, 'mirrors FogExp2 with density 0');
  assert.equal(capturedStudioScene.fog.density, 0);
  assert.equal(capturedStudioScene.environment, fakeEnv, 'mirrors world environment');
  assert.equal(capturedStudioScene.environmentIntensity, 0, 'zeroes environment contribution in studio');

  let dirCount = 0,
    dirShadow = 0,
    ptCount = 0,
    ptShadow = 0,
    spCount = 0;
  capturedStudioScene.traverse(o => {
    if (!o.visible) return;
    if (o.isDirectionalLight) {
      dirCount++;
      if (o.castShadow) {
        dirShadow++;
        assert.equal(o.shadow.intensity, 0);
        assert.equal(o.shadow.mapSize.x, 1);
      }
    } else if (o.isPointLight) {
      ptCount++;
      if (o.castShadow) {
        ptShadow++;
        assert.equal(o.shadow.intensity, 0);
      }
    } else if (o.isSpotLight) {
      spCount++;
    }
  });
  assert.equal(dirCount, 3, 'matches 3 directional lights');
  assert.equal(dirShadow, 2, 'matches 2 directional shadow casters');
  assert.equal(ptCount, 1, 'matches 1 point light');
  assert.equal(ptShadow, 1, 'matches 1 point shadow caster');
  assert.equal(spCount, 1, 'matches 1 spot light');

  resolveCompile();
  const copy = await started.promise;
  assert.ok(copy.t && copy.t === copy.target);
  assert.equal(actor.group.parent, actorParent, 'actor is back in the world while the copy is pending');
  assert.equal(target, null);
  assert.equal(clearAlpha, 1);
  assert.equal(renderer.shadowMap.autoUpdate, true);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  assert.equal(studio.getCached('npc', null), '');
  read.resolve(copy.out.fill(255));
  const url = await pending;
  assert.equal(url, 'data:image/webp;base64,ok');
  assert.equal(studio.getCached('npc', null), url);
  renderer.compileAsync = undefined;
  renderer.readRenderTargetPixelsAsync = async () => {
    throw new Error('lost context');
  };
  assert.equal(await studio.getCachedAsync('other', actor), '');
  assert.equal(actor.group.parent, actorParent);
  assert.equal(target, null);
  assert.equal(renderer.shadowMap.autoUpdate, true, 'restores renderer shadowMap.autoUpdate');
  studio.dispose();
  fakeEnv.dispose();
});

test('crowd lifecycle and batches skip rig baking when zero people exist', () => {
  const parent = new THREE.Group();
  let buildFigureCalls = 0;
  let pressCalls = 0;
  const batchesApi = createCrowdBatches({
    parent,
    buildFigure: () => {
      buildFigureCalls++;
      return {};
    },
    buildMaterial: () => new THREE.MeshStandardMaterial(),
    createCrowdPose: () => ({}),
  });
  const lifecycle = createCrowdLifecycle({
    crowds: [],
    batchManager: batchesApi,
    prepareCrowds: () => {
      throw new Error('prepareCrowds should not run for empty crowds');
    },
  });
  const built = lifecycle.batchCrowds();
  assert.equal(built.people, 0);
  assert.equal(built.batches.length, 0);
  assert.equal(batchesApi.poseTexture, null);
  assert.equal(buildFigureCalls, 0);
  assert.equal(pressCalls, 0);
  batchesApi.dropCrowdBatches();
});

test('herdRunStills marks StandingMesh warmWhenEmpty', () => {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const stills = herdRunStills({ count: 2, adults: 2, halt: new Float32Array([1, 2]), mother: new Int32Array([-1, -1]) }, g, mat);
  stills.add(geo, true, 8);
  assert.equal(g.children[0].userData.warmWhenEmpty, true);
  g.children[0].geometry.dispose();
  geo.dispose();
  mat.dispose();
});
