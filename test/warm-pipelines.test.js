import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { createPipelineWarmup } from '../rendering/loading/warm-pipelines.js';

const CONDITION_SATISFIED = 0x911c;
const TIMEOUT_EXPIRED = 0x911a;
const WAIT_FAILED = 0x911d;

// A renderer that records what Three would draw for a view (the meshes and lights that pass the view's layers, into the
// target, viewport and scissor it was given) and whose fence is passed by hand.
function mockRenderer(programsOf) {
  let target = null;
  let face = 0;
  let mip = 0;
  let flushed = 0;
  let deleted = 0;
  const viewport = new THREE.Vector4(0, 0, 1280, 720);
  const scissor = new THREE.Vector4(0, 0, 1280, 720);
  let scissorTest = false;
  const strays = new Map();
  const forced = []; // the answers the next questions give, one each, whatever the card did
  // Three's setters take either a vector or four numbers.
  const set = (into, x, y, width, height) => (typeof x === 'number' ? into.set(x, y, width, height) : into.copy(x));
  return {
    info: { render: { calls: 0 } },
    shadowMap: { autoUpdate: true, needsUpdate: true },
    autoClear: true,
    renders: [],
    properties: { get: material => programsOf.get(material) ?? strays.get(material) ?? strays.set(material, {}).get(material) },
    getRenderTarget: () => target,
    setRenderTarget(next, nextFace = 0, nextMip = 0) {
      target = next;
      face = nextFace;
      mip = nextMip;
    },
    getActiveCubeFace: () => face,
    getActiveMipmapLevel: () => mip,
    getViewport: out => out.copy(viewport),
    setViewport: (x, y, width, height) => set(viewport, x, y, width, height),
    getScissor: out => out.copy(scissor),
    setScissor: (x, y, width, height) => set(scissor, x, y, width, height),
    getScissorTest: () => scissorTest,
    setScissorTest: value => (scissorTest = value),
    getContext: () => ({
      SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
      TIMEOUT_EXPIRED,
      WAIT_FAILED,
      fenceSync: () => ({}),
      flush: () => flushed++,
      deleteSync: () => deleted++,
      clientWaitSync: () => (forced.length ? forced.shift() : TIMEOUT_EXPIRED),
    }),
    render(scene, camera) {
      const drawn = [];
      const lights = [];
      scene.traverseVisible(object => {
        if (!object.layers.test(camera.layers)) return;
        if (object.isMesh || object.isPoints || object.isLine || object.isSprite) drawn.push(object);
        if (object.isLight) lights.push(object);
      });
      this.renders.push({
        drawn,
        materials: drawn.map(object => object.material),
        fog: scene.fog,
        lights,
        culled: drawn.map(object => object.frustumCulled),
        target,
        viewport: (target ? target.viewport : viewport).clone(),
        scissor: (target ? target.scissor : scissor).clone(),
        scissorTest: target ? target.scissorTest : scissorTest,
        autoClear: this.autoClear,
        shadowAuto: this.shadowMap.autoUpdate,
        shadowNeeds: this.shadowMap.needsUpdate,
      });
    },
    pass: () => forced.push(CONDITION_SATISFIED), // one question finds the card has passed the fence
    fail: () => forced.push(WAIT_FAILED), // one question finds the fence lost with the context
    get flushed() {
      return flushed;
    },
    get deleted() {
      return deleted;
    },
  };
}

// A program wrapper as Three keeps it on a material: an id, and whether its link is complete.
function program(id, ready = true) {
  let linked = ready;
  return { id, isReady: () => linked, link: () => (linked = true) };
}

// The fixtures of one scene: a camera looking at the origin from twenty metres, a sun, and meshes that differ in what
// the warm-up picks by.
function fixtures(t) {
  // Run queued tasks without keeping a browser port alive in the Node test runner.
  t.mock.method(
    globalThis,
    'MessageChannel',
    class {
      port1 = {};
      port2 = { postMessage: () => setImmediate(() => this.port1.onmessage()) };
    },
  );
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 500);
  camera.position.set(0, 0, 20);
  camera.lookAt(0, 0, 0);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight();
  const ground = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial());
  const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), ground.material); // the same programs and layout: one representative
  const behind = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), ground.material); // out of the view
  behind.position.z = 200;
  const tree = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), ground.material, 2); // another vertex layout
  tree.position.x = -3;
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); // still linking
  lamp.position.x = 3;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); // never compiled
  chest.position.x = 5;
  const curtain = new THREE.Mesh(new THREE.BoxGeometry(), ground.material); // not shown
  curtain.visible = false;
  const rain = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); // on a layer the view does not see
  rain.position.x = -5;
  rain.layers.set(5);
  const birds = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 6, 0)]), ground.material); // positions only
  scene.add(sun, ground, wall, behind, tree, lamp, chest, curtain, rain, birds);
  const linked = program(1);
  const linking = program(2, false);
  const programsOf = new Map([
    [ground.material, { programs: new Map([['target', linked]]) }],
    [lamp.material, { programs: new Map([['target', linking]]) }],
  ]);
  const renderer = mockRenderer(programsOf);
  const target = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, format: THREE.RGBFormat });
  let into = target;
  const lookedUp = [];
  const warm = createPipelineWarmup({
    renderer,
    scene,
    camera,
    target: () => into,
    useProgram: program => lookedUp.push(program),
    place: () => scene.updateMatrixWorld(),
  });
  // Lets the pump ask about the fence and draw what it may.
  const settle = () => new Promise(resolve => setTimeout(resolve, 15));
  return {
    renderer,
    scene,
    camera,
    sun,
    ground,
    wall,
    behind,
    tree,
    lamp,
    chest,
    curtain,
    rain,
    birds,
    linked,
    linking,
    programsOf,
    lookedUp,
    warm,
    settle,
    setTarget: next => (into = next),
    target,
  };
}

test('the pipeline warm-up queues one representative per linked (program, vertex layout) in the view, and hands them over one at a time', async t => {
  const f = fixtures(t);
  assert.equal(
    f.warm.enqueue(),
    3,
    'the ground (for it and the wall), the instanced tree and the points; not the unlinked, uncompiled, hidden, other-layer or out-of-view meshes',
  );
  assert.equal(f.renderer.renders.length, 1, 'the first is drawn at once: the card is idle');
  assert.equal(f.warm.busy, true);
  const first = f.renderer.renders[0];
  assert.deepEqual(first.drawn, [f.ground]);
  assert.deepEqual(first.lights, [f.sun], "the view's light, lent to the draw so the program is the scene's");
  assert.deepEqual(first.viewport.toArray(), [0, 0, 1, 1]);
  assert.deepEqual(first.scissor.toArray(), [0, 0, 1, 1]);
  assert.equal(first.scissorTest, true);
  assert.equal(first.target, f.target);
  assert.equal(first.autoClear, false, 'nothing cleared');
  assert.equal(first.shadowAuto, false, 'no shadow map drawn');
  assert.equal(first.shadowNeeds, false);
  assert.deepEqual(f.lookedUp, [f.linked], "the program's uniforms looked up before its draw");
  assert.equal(f.renderer.flushed, 1, 'the draw is handed to the card at once');
  // Everything is put back after the draw.
  assert.equal(f.renderer.getRenderTarget(), null);
  assert.equal(f.renderer.autoClear, true);
  assert.equal(f.renderer.shadowMap.autoUpdate, true);
  assert.equal(f.renderer.shadowMap.needsUpdate, true);
  assert.equal(f.camera.layers.mask, 1);
  assert.equal(f.ground.layers.mask, 1);
  assert.equal(f.sun.layers.mask, 1);
  assert.equal(f.ground.frustumCulled, true);
  assert.deepEqual(f.target.viewport.toArray(), [0, 0, 640, 360]);
  assert.deepEqual(f.target.scissor.toArray(), [0, 0, 640, 360]);
  assert.equal(f.target.scissorTest, false);
  // Nothing more is drawn until the card passes the first draw's fence.
  await f.settle();
  assert.equal(f.renderer.renders.length, 1);
  assert.deepEqual(f.renderer.renders[0].culled, [false], 'drawn wherever it stands');
  f.renderer.pass();
  await f.settle();
  assert.equal(f.renderer.renders.length, 2);
  assert.deepEqual(f.renderer.renders[1].drawn, [f.tree]);
  assert.equal(f.renderer.deleted, 1, 'the passed fence is let go');
  f.renderer.pass();
  await f.settle();
  assert.equal(f.renderer.renders.length, 3);
  assert.deepEqual(f.renderer.renders[2].drawn, [f.birds]);
  assert.equal(f.renderer.deleted, 2, 'each passed fence is let go');
  assert.equal(f.warm.busy, true, 'the last draw is in flight until the card passes its fence');
  f.renderer.pass();
  await f.settle();
  assert.equal(f.renderer.renders.length, 3, 'the queue is empty: the pass ends');
  assert.equal(f.warm.busy, false);
  assert.equal(f.renderer.deleted, 3);
  assert.equal(f.tree.layers.mask, 1);
  assert.equal(f.tree.frustumCulled, true);
});

test('a later enqueue queues only what is new, and the same combination is never handed over twice', async t => {
  const f = fixtures(t);
  assert.equal(
    f.warm.enqueue({ cull: false }),
    3,
    'behind the camera, the same programs and layout as the ground: queued once for them all',
  );
  assert.equal(f.renderer.renders.length, 1);
  assert.equal(f.warm.enqueue({ cull: false }), 0, 'nothing new, queued or handed over');
  f.linking.link();
  const ship = new THREE.Mesh(new THREE.CylinderGeometry(), f.lamp.material); // new since, with the now-linked program
  f.scene.add(ship);
  assert.equal(f.warm.enqueue({ cull: false }), 1, 'the lamp and the ship share the program and the layout: one more');
  for (let i = 0; i < 4; i++) {
    f.renderer.pass();
    await f.settle();
  }
  assert.deepEqual(
    f.renderer.renders.map(render => render.drawn[0]),
    [f.ground, f.tree, f.birds, f.lamp],
  );
  assert.equal(f.warm.busy, false);
});

test('stop drops the queue: the draw in flight is passed by the card and nothing more is drawn', async t => {
  const f = fixtures(t);
  f.warm.enqueue({ cull: false });
  assert.equal(f.renderer.renders.length, 1);
  f.warm.stop();
  f.renderer.pass();
  await f.settle();
  assert.equal(f.renderer.renders.length, 1);
  assert.equal(f.warm.busy, false);
  assert.equal(f.camera.layers.mask, 1);
  assert.equal(f.renderer.getRenderTarget(), null);
  assert.equal(f.warm.enqueue({ cull: false }), 2, 'what was dropped can be queued again, the draw in flight cannot');
  for (let i = 0; i < 2; i++) {
    f.renderer.pass();
    await f.settle();
  }
  assert.deepEqual(
    f.renderer.renders.map(render => render.drawn[0]),
    [f.ground, f.tree, f.birds],
  );
});

test('the screen is the target when the scene draws straight to it, and another target format is another set of pipelines', async t => {
  const f = fixtures(t);
  f.setTarget(null);
  assert.equal(f.warm.enqueue(), 3);
  const screen = f.renderer.renders[0];
  assert.equal(screen.target, null);
  assert.deepEqual(screen.viewport.toArray(), [0, 0, 1, 1]);
  assert.deepEqual(screen.scissor.toArray(), [0, 0, 1, 1]);
  assert.equal(screen.scissorTest, true);
  for (let i = 0; i < 3; i++) {
    f.renderer.pass();
    await f.settle();
  }
  assert.equal(f.warm.busy, false);
  assert.equal(f.renderer.renders.length, 3);
  // The renderer's own viewport and scissor are back.
  const viewport = new THREE.Vector4();
  f.renderer.getViewport(viewport);
  assert.deepEqual(viewport.toArray(), [0, 0, 1280, 720]);
  assert.equal(f.renderer.getScissorTest(), false);
  // The same screen again: nothing new. A target of other formats: everything again.
  assert.equal(f.warm.enqueue(), 0);
  f.setTarget(f.target);
  assert.equal(f.warm.enqueue(), 3, 'other formats: other pipelines');
  f.warm.stop();
  f.renderer.pass();
  await f.settle();
  assert.equal(f.warm.busy, false);
});

test('a light hidden since the enqueue is not lent, and a lost fence is not waited for', async t => {
  const f = fixtures(t);
  f.warm.enqueue({ cull: false });
  assert.deepEqual(f.renderer.renders[0].lights, [f.sun]);
  f.sun.visible = false;
  f.renderer.fail(); // the context was lost: the fence cannot be passed
  await f.settle();
  assert.equal(f.renderer.renders.length, 2, 'the pump went on past the lost fence');
  assert.deepEqual(f.renderer.renders[1].lights, [], 'the hidden light is left out');
  assert.equal(f.sun.layers.mask, 1);
  assert.equal(f.warm.busy, true, 'the rest of the queue waits for a fence again');
  f.warm.stop();
});

test('the warm-up draws on the layer the context reserves for it', () => {
  assert.equal(RENDER_LAYERS.warmDraw, 29);
});

test('enqueuePasses warms full-screen passes into their own targets without colliding across formats and releases scratch geometry on dispose', async t => {
  const f = fixtures(t);
  const aoMat = new THREE.ShaderMaterial();
  const bloomMat = new THREE.ShaderMaterial();
  const presentMat = new THREE.ShaderMaterial();
  const unlinkedMat = new THREE.ShaderMaterial();
  const aoProg = program(10);
  const bloomProg = program(11);
  const presentProg = program(12);
  const unlinkedProg = program(13, false);
  f.programsOf.set(aoMat, { programs: new Map([['t', aoProg]]) });
  f.programsOf.set(bloomMat, { programs: new Map([['t', bloomProg]]) });
  f.programsOf.set(presentMat, { programs: new Map([['t', presentProg]]) });
  f.programsOf.set(unlinkedMat, { programs: new Map([['t', unlinkedProg]]) });
  const aoRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false });
  const bloomA = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, format: THREE.RGBFormat, depthBuffer: false });
  bloomA.texture.internalFormat = 'R11F_G11F_B10F';
  const bloomB = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, format: THREE.RGBFormat, depthBuffer: false });
  bloomB.texture.internalFormat = 'R11F_G11F_B10F';

  const queued = f.warm.enqueuePasses([
    [aoMat, aoRT],
    [bloomMat, bloomA],
    [bloomMat, bloomB], // same format + program as bloomA: deduplicated
    [presentMat, null],
    [unlinkedMat, aoRT], // still linking: skipped
  ]);
  assert.equal(queued, 3, 'ao, one bloom format, and screen present; duplicate bloom format and unlinked pass skipped');
  assert.equal(f.renderer.renders.length, 1);
  assert.equal(f.renderer.renders[0].target, aoRT);
  assert.deepEqual(f.renderer.renders[0].viewport.toArray(), [0, 0, 1, 1]);
  assert.deepEqual(f.renderer.renders[0].scissor.toArray(), [0, 0, 1, 1]);
  assert.equal(f.renderer.renders[0].scissorTest, true);
  assert.equal(f.renderer.renders[0].autoClear, false);
  assert.deepEqual(aoRT.viewport.toArray(), [0, 0, 16, 16], 'pass target viewport restored');
  assert.equal(aoRT.scissorTest, false, 'pass target scissorTest restored');

  // Enqueuing scene objects does not clear previously recorded pass formats or vice versa.
  assert.equal(f.warm.enqueue(), 3);
  for (let i = 0; i < 6; i++) {
    f.renderer.pass();
    await f.settle();
  }
  assert.equal(f.warm.busy, false);
  assert.equal(f.renderer.renders.length, 6);
  assert.equal(f.renderer.renders[1].target, bloomA);
  assert.equal(f.renderer.renders[2].target, null);
  assert.equal(f.renderer.renders[3].target, f.target);
  assert.equal(f.warm.enqueuePasses([[aoMat, aoRT]]), 0, 'already warmed pass is not repeated after scene enqueue');
  assert.equal(f.warm.enqueue(), 0, 'already warmed scene objects are not repeated');

  f.warm.dispose();
  aoRT.dispose();
  bloomA.dispose();
  bloomB.dispose();
});

test('batch submits up to N draws per fence with all uniform lookups before the burst draws', async t => {
  const f = fixtures(t);
  const events = [];
  const origRender = f.renderer.render.bind(f.renderer);
  f.renderer.render = (s, c) => {
    events.push('draw');
    return origRender(s, c);
  };
  const warm = createPipelineWarmup({
    renderer: f.renderer,
    scene: f.scene,
    camera: f.camera,
    target: () => f.target,
    useProgram: prog => events.push('use:' + prog.id),
    place: () => f.scene.updateMatrixWorld(),
  });
  assert.equal(warm.enqueue({ batch: 2 }), 3);
  assert.equal(f.renderer.renders.length, 2, 'first burst submits 2 draws before waiting on one fence');
  assert.equal(f.renderer.flushed, 1, 'one fence and flush per burst');
  assert.deepEqual(events, ['use:1', 'use:1', 'draw', 'draw'], 'all uniform lookups precede the burst draws');
  f.renderer.pass();
  await f.settle();
  assert.equal(f.renderer.renders.length, 3, 'second burst submits the remaining draw');
  assert.equal(f.renderer.flushed, 2);
  f.renderer.pass();
  await f.settle();
  assert.equal(warm.busy, false);
  warm.dispose();
});

test('warmWhenEmpty warms count=0 hidden instanced meshes under visible parents and restores visibility and count', async t => {
  const f = fixtures(t);
  const instGeo = new THREE.BoxGeometry(1, 1, 1);
  const emptyInst = new THREE.InstancedMesh(instGeo, f.ground.material, 4);
  emptyInst.setColorAt(0, new THREE.Color(0xffffff)); // distinct vertexLayout from fixture's uncolored instanced tree
  emptyInst.frustumCulled = false;
  emptyInst.count = 0;
  emptyInst.visible = false;
  emptyInst.userData.warmWhenEmpty = true;
  f.scene.add(emptyInst);

  // A hidden parent group's child with warmWhenEmpty must NOT be warmed (inactive space / hidden chapter part),
  // even though its distinct vertex attribute gives it a fresh vertexLayout key.
  const hiddenGeo = new THREE.BoxGeometry(1, 1, 1);
  hiddenGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(hiddenGeo.attributes.position.count * 3), 3));
  const hiddenGroup = new THREE.Group();
  hiddenGroup.visible = false;
  const hiddenInst = new THREE.InstancedMesh(hiddenGeo, f.ground.material, 4);
  hiddenInst.frustumCulled = false;
  hiddenInst.count = 0;
  hiddenInst.visible = false;
  hiddenInst.userData.warmWhenEmpty = true;
  hiddenGroup.add(hiddenInst);
  f.scene.add(hiddenGroup);

  let seenVisible = false;
  let seenCount = 0;
  const origRender = f.renderer.render.bind(f.renderer);
  f.renderer.render = (s, c) => {
    if (emptyInst.visible) {
      seenVisible = true;
      seenCount = emptyInst.count;
    }
    return origRender(s, c);
  };
  const warm = createPipelineWarmup({
    renderer: f.renderer,
    scene: f.scene,
    camera: f.camera,
    target: () => f.target,
    place: () => f.scene.updateMatrixWorld(),
  });
  // 3 existing fixture meshes + 1 emptyInst (hiddenInst skipped because hiddenGroup is invisible).
  assert.equal(warm.enqueue({ batch: 4 }), 4);
  assert.equal(seenVisible, true, 'emptyInst temporarily visible during 1x1 warm draw');
  assert.equal(seenCount, 1, 'emptyInst temporarily count=1 during 1x1 warm draw');
  assert.equal(emptyInst.visible, false, 'emptyInst visibility restored after warm draw');
  assert.equal(emptyInst.count, 0, 'emptyInst count restored after warm draw');
  f.renderer.pass();
  await f.settle();
  warm.dispose();
  instGeo.dispose();
  hiddenGeo.dispose();
});

test('flush warms zero-range staged meshes, warmWhenEmpty meshes, and out-of-frustum unique layouts while skipping in-frustum ones', async t => {
  const f = fixtures(t);
  // Staged hand-over mesh: drawRange is temporarily (0, 0), real range stored in userData.warmDrawRange.
  const stagedGeo = new THREE.BoxGeometry(1, 1, 1);
  stagedGeo.setDrawRange(0, 0);
  stagedGeo.userData.warmDrawRange = { start: 0, count: 36 };
  const stagedInst = new THREE.InstancedMesh(stagedGeo, f.ground.material, 4);
  stagedInst.setColorAt(0, new THREE.Color(0xffffff));
  stagedInst.frustumCulled = false;
  stagedInst.count = 0;
  stagedInst.visible = false;
  stagedInst.userData.warmWhenEmpty = true;
  f.scene.add(stagedInst);

  // Out-of-frustum visible mesh with a unique vertex layout (extra color attribute): not drawn by first frame.
  const behindGeo = new THREE.BoxGeometry(1, 1, 1);
  behindGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(behindGeo.attributes.position.count * 3), 3));
  const behindUnique = new THREE.Mesh(behindGeo, f.ground.material);
  behindUnique.position.set(0, 0, 40);
  f.scene.add(behindUnique);

  let observedDrawRange = -1;
  const origRender = f.renderer.render.bind(f.renderer);
  f.renderer.render = (s, c) => {
    if (stagedInst.visible) observedDrawRange = stagedGeo.drawRange.count;
    return origRender(s, c);
  };
  const warm = createPipelineWarmup({
    renderer: f.renderer,
    scene: f.scene,
    camera: f.camera,
    target: () => f.target,
    place: () => f.scene.updateMatrixWorld(),
  });
  // Flush without prior enqueue: should submit ONLY stagedInst and behindUnique (NOT ground/tree/birds which are visible in-frustum,
  // and NOT f.behind which shares f.ground's in-frustum key).
  const flushed = warm.flush();
  assert.equal(flushed, 2, 'submits only combinations absent from the first frame');
  assert.equal(observedDrawRange, 36, 'temporarily restores warmDrawRange during 1x1 draw');
  assert.equal(stagedGeo.drawRange.count, 0, 'restores zero drawRange after 1x1 draw');
  assert.equal(stagedInst.visible, false, 'restores warmWhenEmpty visibility');
  assert.equal(stagedInst.count, 0, 'restores warmWhenEmpty count');
  assert.deepEqual(
    f.renderer.renders.map(r => r.drawn[0]),
    [stagedInst, behindUnique],
  );
  // A second flush submits nothing: keys are marked drawn.
  assert.equal(warm.flush(), 0);
  warm.dispose();
  stagedGeo.dispose();
  behindGeo.dispose();
});

test('enqueue with immediate: true submits newly linked pipelines without waiting for an earlier fence', async t => {
  const f = fixtures(t);
  const warm = createPipelineWarmup({
    renderer: f.renderer,
    scene: f.scene,
    camera: f.camera,
    target: () => f.target,
    place: () => f.scene.updateMatrixWorld(),
  });
  // First burst leaves an in-flight fence pending.
  assert.equal(warm.enqueue({ batch: 1 }), 3);
  assert.equal(f.renderer.renders.length, 1);
  // Immediate enqueue drains remaining queued items right away without waiting for f.renderer.pass().
  const lateGeo = new THREE.PlaneGeometry(1, 1);
  lateGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(lateGeo.attributes.position.count * 3), 3));
  const late = new THREE.Mesh(lateGeo, f.ground.material);
  f.scene.add(late);
  assert.equal(warm.enqueue({ batch: 4, immediate: true }), 1);
  assert.equal(f.renderer.renders.length, 4, 'immediate enqueue drained remaining and newly added pipelines');
  f.renderer.pass();
  await f.settle();
  warm.dispose();
  late.geometry.dispose();
});

test('drawNow draws hidden objects and their shadows into a pixel at once, puts everything back, and draws a combination once', async t => {
  const f = fixtures(t);
  f.renderer.shadowMap.enabled = true;
  f.renderer.shadowMap.type = THREE.PCFShadowMap;
  // The sun casts into a map of its own formats; the warm-up draws a caster's shadow into a 1x1 target of those formats.
  f.sun.castShadow = true;
  f.sun.shadow.map = new THREE.WebGLRenderTarget(512, 512);
  f.sun.shadow.map.depthTexture = new THREE.DepthTexture(512, 512, THREE.UnsignedIntType);
  // A cast member raised hidden behind a curtain: a hidden group, a hidden body in it, and a shadow material of its own.
  const member = new THREE.Group();
  member.visible = false;
  const body = new THREE.Mesh(new THREE.TorusGeometry(), f.ground.material);
  body.visible = false;
  body.castShadow = true;
  body.customDepthMaterial = new THREE.MeshDepthMaterial();
  f.ground.material.side = THREE.DoubleSide;
  member.add(body);
  f.scene.add(member);
  const depth = program(9);
  f.programsOf.set(body.customDepthMaterial, { programs: new Map([['shadow', depth]]) });
  f.scene.fog = new THREE.FogExp2(0xffffff, 0.01);
  const loose = new THREE.Mesh(new THREE.ConeGeometry(), f.ground.material); // in no scene: no lights to draw it with
  const kept = f.warm.drawNow([member, loose]);
  assert.equal(f.renderer.renders.length, 2, 'the body and its shadow, handed over at once without waiting on a fence');
  const [colour, shadow] = f.renderer.renders;
  assert.deepEqual(colour.drawn, [body], 'drawn hidden as it is, alone on the warm layer');
  assert.deepEqual(colour.lights, [f.sun]);
  assert.equal(colour.materials[0], f.ground.material);
  assert.equal(colour.target, f.target);
  assert.deepEqual(colour.scissor.toArray(), [0, 0, 1, 1]);
  assert.equal(colour.shadowAuto, false, 'no live shadow map drawn');
  assert.deepEqual(shadow.drawn, [body]);
  assert.equal(shadow.materials[0], body.customDepthMaterial, 'in the material the shadow pass draws it with');
  assert.equal(colour.fog, f.scene.fog, "the colour drawn in the scene's fog");
  assert.equal(shadow.fog, null, 'the shadow with none, as the pass draws it with no scene');
  assert.equal(body.customDepthMaterial.side, THREE.DoubleSide, 'set as the shadow pass sets it');
  assert.notEqual(shadow.target, f.sun.shadow.map, 'nothing of the live map is written');
  assert.deepEqual([shadow.target.width, shadow.target.height], [1, 1]);
  assert.equal(shadow.target.depthTexture.type, THREE.UnsignedIntType, "in the map's attachment formats");
  assert.equal(shadow.target.texture.type, f.sun.shadow.map.texture.type);
  assert.deepEqual(f.lookedUp, [f.linked, depth], 'uniforms looked up before the draws');
  // Everything is put back.
  assert.equal(member.visible, false);
  assert.equal(body.visible, false);
  assert.equal(body.material, f.ground.material);
  assert.ok(f.scene.fog.isFogExp2);
  assert.equal(body.layers.mask, 1);
  assert.equal(f.sun.layers.mask, 1);
  assert.equal(f.renderer.getRenderTarget(), null);
  // The promise is kept once the card passes the draws.
  let count = null;
  kept.then(n => (count = n));
  await f.settle();
  assert.equal(count, null);
  f.renderer.pass();
  await f.settle();
  assert.equal(count, 2);
  // Drawn once: neither again, nor the pump's same combination.
  assert.equal(await Promise.race([f.warm.drawNow([member]), f.settle().then(() => 'waiting')]), 0);
  assert.equal(f.renderer.renders.length, 2);
  // Without shadows, and with the target's own format, a body of another layout is drawn in colour only.
  const other = new THREE.Mesh(new THREE.SphereGeometry().deleteAttribute('uv'), f.ground.material);
  other.castShadow = true;
  other.customDepthMaterial = body.customDepthMaterial;
  member.add(other);
  f.warm.drawNow([member], { shadows: false });
  assert.equal(f.renderer.renders.length, 3);
  assert.deepEqual(f.renderer.renders[2].drawn, [other]);
  const scratch = shadow.target;
  let disposed = 0;
  scratch.addEventListener('dispose', () => disposed++);
  f.warm.dispose();
  assert.equal(disposed, 1, 'the scratch shadow target goes with the warm-up');
});

test('targetOf and around draw what hangs under an extra scene into its own target in its own state, for enqueue and drawNow alike', async t => {
  const f = fixtures(t);
  const fx = new THREE.Scene();
  const spark = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  fx.add(spark);
  f.programsOf.set(spark.material, { programs: new Map([['target', program(7)]]) });
  const small = new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType, depthBuffer: false });
  const arounds = [];
  const warm = createPipelineWarmup({
    renderer: f.renderer,
    scene: f.scene,
    extraScenes: [fx],
    camera: f.camera,
    target: () => f.target,
    targetOf: scene => (scene === fx ? small : undefined),
    around: (scene, draw) => {
      arounds.push(scene);
      draw();
    },
    place: () => f.scene.updateMatrixWorld(),
  });
  assert.equal(warm.enqueue({ batch: 8 }), 4, 'the scene three, and the spark once');
  f.renderer.pass();
  await f.settle();
  const sparkDraw = f.renderer.renders.find(r => r.drawn.includes(spark));
  assert.equal(sparkDraw.target, small, 'the spark into its own target');
  assert.ok(
    f.renderer.renders.filter(r => !r.drawn.includes(spark)).every(r => r.target === f.target),
    'the rest into the scene target',
  );
  assert.equal(arounds.length, 4, 'every warm draw runs inside around');
  assert.equal(arounds.filter(scene => scene === fx).length, 1);
  // A second spark in another material, hidden: drawNow draws it into the small target too.
  const ember = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  ember.visible = false;
  fx.add(ember);
  f.programsOf.set(ember.material, { programs: new Map([['target', program(8)]]) });
  const now = warm.drawNow([ember], { shadows: false });
  f.renderer.pass();
  assert.equal(await now, 1);
  assert.equal(f.renderer.renders.at(-1).target, small);
  assert.equal(ember.visible, false);
  warm.dispose();
});

test('targetOf null draws what hangs under an extra scene into the screen, while undefined keeps the scene target', async t => {
  const f = fixtures(t);
  const names = new THREE.Scene();
  const name = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ transparent: true }));
  names.add(name);
  f.programsOf.set(name.material, { programs: new Map([['target', program(7)]]) });
  const warm = createPipelineWarmup({
    renderer: f.renderer,
    scene: f.scene,
    extraScenes: [names],
    camera: f.camera,
    target: () => f.target,
    targetOf: scene => (scene === names ? null : undefined),
    place: () => f.scene.updateMatrixWorld(),
  });
  assert.equal(warm.enqueue({ batch: 8 }), 4, 'the scene three, and the name once');
  f.renderer.pass();
  await f.settle();
  assert.equal(f.renderer.renders.find(r => r.drawn.includes(name)).target, null, 'the name into the screen');
  assert.ok(
    f.renderer.renders.filter(r => !r.drawn.includes(name)).every(r => r.target === f.target),
    'the rest into the scene target',
  );
  warm.dispose();
});

test("drawNow draws a point light's shadow with the light set on the distance material, as the shadow pass sets it", async t => {
  const f = fixtures(t);
  f.renderer.shadowMap.enabled = true;
  const lamp = new THREE.PointLight();
  lamp.castShadow = true;
  lamp.shadow.map = new THREE.WebGLRenderTarget(512, 512);
  f.scene.add(lamp);
  const body = new THREE.Mesh(new THREE.TorusGeometry(), f.ground.material);
  body.castShadow = true;
  body.customDistanceMaterial = new THREE.MeshDistanceMaterial();
  f.scene.add(body);
  f.programsOf.set(body.customDistanceMaterial, { programs: new Map([['shadow', program(9)]]) });
  f.programsOf.get(body.customDistanceMaterial).light = undefined;
  let seen;
  const render = f.renderer.render;
  f.renderer.render = function (scene, camera) {
    if (body.material.isMeshDistanceMaterial) seen = f.renderer.properties.get(body.material).light;
    return render.call(this, scene, camera);
  };
  f.warm.drawNow([body]);
  assert.equal(seen, lamp, 'a distance material read without its light throws in Three');
});
