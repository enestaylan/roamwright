import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHandOver } from '../runtime/workers/hand-over.js';
import { mockRenderer } from './mock-renderer.js';
import { collectSubtreeTextures, geometryByteSize, textureByteSize } from '../rendering/loading/pre-show-collect.js';
import { createPreShow } from '../rendering/loading/pre-show.js';
import { createSentAhead } from '../rendering/loading/sent-ahead.js';
import { cardOnly } from '../geometry/rooms/card-only.js';

function makeBoxGeometry(floats = 72) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(floats), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(floats), 3));
  return g;
}

test('geometryByteSize and textureByteSize measure attribute and texture bytes', () => {
  const g = makeBoxGeometry(30); // 30 floats * 4 bytes * 2 attributes = 240 bytes
  g.setIndex([0, 1, 2]); // Uint16Array(3) = 6 bytes
  assert.equal(geometryByteSize(g), 246);
  assert.equal(geometryByteSize(null), 0);

  const data = new Uint8Array(64 * 64 * 4);
  const tex = new THREE.DataTexture(data, 64, 64);
  tex.generateMipmaps = false;
  assert.equal(textureByteSize(tex), 64 * 64 * 4);
  tex.generateMipmaps = true;
  assert.equal(textureByteSize(tex), Math.round(64 * 64 * 4 * 1.33));
  assert.equal(textureByteSize(null), 0);
});

test('collectSubtreeTextures deduplicates standard maps, shader uniforms and explicit extras', () => {
  const mapA = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  const mapB = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  const mapC = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(makeBoxGeometry(), new THREE.MeshStandardMaterial({ map: mapA, roughnessMap: mapA })),
    new THREE.Mesh(makeBoxGeometry(), new THREE.ShaderMaterial({ uniforms: { uTex: { value: mapB }, uScalar: { value: 1 } } })),
  );
  const found = collectSubtreeTextures(group, [mapC, mapA]);
  assert.deepEqual(found, [mapC, mapA, mapB]);
});

test('prepare paces textures and hidden-subtree meshes across frames, warms once per pipeline, and restores state', async () => {
  const renderer = mockRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const sun = new THREE.DirectionalLight();
  scene.add(sun);

  const liveTarget = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
  renderer.setRenderTarget(liveTarget);

  let frames = 0;
  let handOver;
  const painted = async () => {
    frames++;
    handOver.frameDrawn();
  };
  // Budget fits 1 texture or 1 mesh (each mesh is 72*4*2 = 576 bytes) per frame.
  handOver = createHandOver({ painted, frameShare: () => 600 });

  const preShow = createPreShow({
    renderer,
    scene,
    camera,
    target: () => liveTarget,
    handOver,
    painted,
    maxMeshesPerFrame: 2,
    maxTexturesPerFrame: 1,
  });

  const extraTex = new THREE.DataTexture(new Uint8Array(16 * 16 * 4), 16, 16);
  const emptyTex = new THREE.DataTexture(null, 16, 16);
  const material = new THREE.MeshStandardMaterial();
  const hiddenGroup = new THREE.Group();
  hiddenGroup.visible = false;
  const meshes = Array.from({ length: 3 }, () => {
    const m = new THREE.Mesh(makeBoxGeometry(72), material);
    m.castShadow = true;
    hiddenGroup.add(m);
    return m;
  });
  scene.add(hiddenGroup);

  const standaloneGeo = makeBoxGeometry(18);
  const summary = await preShow.prepare(hiddenGroup, {
    textures: [extraTex, emptyTex],
    geometries: [standaloneGeo],
  });

  assert.equal(summary.textures, 1, 'uploads filled texture and skips empty DataTexture');
  assert.equal(summary.geometries, 4, 'uploads 3 attached meshes + 1 standalone geometry');
  assert.equal(renderer.initedTextures.length, 1);
  assert.equal(renderer.initedTextures[0], extraTex);
  assert.equal(preShow.isUploaded(extraTex), true);
  assert.equal(preShow.isUploaded(emptyTex), false);
  assert.equal(preShow.isUploaded(standaloneGeo), true);
  assert.ok(frames >= 3, `expected multi-frame pacing, got ${frames} yields`);

  // First mesh warms the native pipeline in the main scene (3 vertices, scene matrix auto-update off);
  // subsequent meshes with same material+layout upload via the 1-object scratch scene (0 vertices, no live lights).
  assert.equal(renderer.renders.length, 4);
  assert.equal(renderer.renders[0].drawn[0].drawCount, 3);
  assert.equal(renderer.renders[0].lights.length, 1);
  assert.equal(renderer.renders[1].drawn[0].drawCount, 0);
  assert.equal(renderer.renders[1].lights.length, 0);
  assert.equal(renderer.renders[2].drawn[0].drawCount, 0);
  assert.equal(renderer.renders[2].lights.length, 0);
  assert.equal(renderer.renders[3].drawn[0].drawCount, 0);
  assert.equal(scene.matrixWorldAutoUpdate, true);
  for (const r of renderer.renders) {
    assert.equal(r.autoClear, false);
    assert.equal(r.shadowAuto, false);
    assert.equal(r.shadowNeeds, false);
    assert.equal(r.drawn[0].castShadow, false);
    assert.equal(r.drawn[0].frustumCulled, false);
  }

  // All visibility, layers, shadow flags, drawRanges and render target restored.
  assert.equal(hiddenGroup.visible, false);
  assert.equal(camera.layers.mask, 1);
  assert.equal(sun.layers.mask, 1);
  assert.equal(renderer.getRenderTarget(), liveTarget);
  for (const m of meshes) {
    assert.equal(m.visible, true);
    assert.equal(m.castShadow, true);
    assert.equal(m.layers.mask, 1);
    assert.equal(m.geometry.drawRange.count, Infinity);
  }

  // Second call is a no-op because geometries and textures are remembered.
  const second = await preShow.prepare(hiddenGroup, { textures: [extraTex], geometries: [standaloneGeo] });
  assert.deepEqual(second, { textures: 0, geometries: 0, bytes: 0 });
  preShow.dispose();
  liveTarget.dispose();
});

test('prepare respects AbortSignal between frames without leaking state', async () => {
  const renderer = mockRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const controller = new AbortController();
  const painted = async () => {
    controller.abort(new Error('stopped'));
  };
  const preShow = createPreShow({ renderer, scene, camera, painted, maxMeshesPerFrame: 1 });
  const group = new THREE.Group();
  group.visible = false;
  const mat = new THREE.MeshStandardMaterial();
  group.add(new THREE.Mesh(makeBoxGeometry(), mat), new THREE.Mesh(makeBoxGeometry(), mat));
  scene.add(group);

  await assert.rejects(() => preShow.prepare(group, { signal: controller.signal }), /stopped/);
  assert.equal(renderer.renders.length, 1);
  assert.equal(group.visible, false);
  preShow.dispose();
});

test('prepare compiles standalone scratch material asynchronously once before first draw', async () => {
  const renderer = mockRenderer();
  const events = [];
  renderer.compileAsync = async () => {
    events.push('compileAsync');
  };
  const origRender = renderer.render.bind(renderer);
  renderer.render = (s, c) => {
    events.push('render');
    return origRender(s, c);
  };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const preShow = createPreShow({ renderer, scene, camera, painted: async () => {}, maxMeshesPerFrame: 4 });
  await preShow.prepare([], { geometries: [makeBoxGeometry(18), makeBoxGeometry(18)] });
  assert.deepEqual(events, ['compileAsync', 'render', 'render']);
  preShow.dispose();
});

test('a geometry that changes between shapes is sent with a weight for each of them', async () => {
  const renderer = mockRenderer(),
    weights = [],
    render = renderer.render.bind(renderer);
  renderer.render = (scene, camera) => {
    scene.traverse(object => object.isMesh && weights.push(object.morphTargetInfluences?.length));
    return render(scene, camera);
  };
  const beating = makeBoxGeometry(18);
  beating.morphAttributes.position = [1, 2].map(() => new THREE.Float32BufferAttribute(new Float32Array(18), 3));
  const preShow = createPreShow({ renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), painted: async () => {} });
  await preShow.prepare([], { geometries: [beating] });
  assert.deepEqual(weights, [2], 'three.js reads them as it uploads the shapes');
  preShow.dispose();
});

test('prepare skips offscreen pipeline draw when live target is null (direct-to-screen)', async () => {
  const renderer = mockRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  scene.add(new THREE.DirectionalLight());
  const mesh = new THREE.Mesh(makeBoxGeometry(36), new THREE.MeshStandardMaterial());
  scene.add(mesh);

  const preShow = createPreShow({
    renderer,
    scene,
    camera,
    target: () => null,
    painted: async () => {},
    maxMeshesPerFrame: 2,
  });
  await preShow.prepare(mesh);
  assert.equal(renderer.renders.length, 1);
  assert.equal(renderer.renders[0].drawn[0].drawCount, 0, 'uploads VBO via scratch rig without compiling an offscreen-RT variant');
  assert.equal(renderer.renders[0].lights.length, 0);

  // Detached subtrees (e.g. scene-only set hosts not yet attached to scene) must also upload via the shared
  // scratch RawShaderMaterial rather than compiling their real material in the zero-light scratch scene.
  const detachedMat = new THREE.MeshStandardMaterial();
  const detachedMesh = new THREE.Mesh(makeBoxGeometry(36), detachedMat);
  await preShow.prepare(detachedMesh);
  assert.equal(renderer.renders.length, 2);
  assert.notEqual(renderer.renders[1].drawn[0].mesh.material, detachedMat);
  assert.equal(renderer.renders[1].drawn[0].mesh.material.isRawShaderMaterial, true);
  preShow.dispose();
});

test('reveal staggers castShadow across frames and restores on cancel or overlap', async () => {
  const renderer = mockRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const waiters = [];
  const painted = () => new Promise(resolve => waiters.push(resolve));
  const stepFrame = async () => {
    const next = waiters.shift();
    if (next) next();
    await Promise.resolve();
    await Promise.resolve();
  };

  const preShow = createPreShow({ renderer, scene, camera, painted, shadowBatchSize: 2 });
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();
  const casters = Array.from({ length: 5 }, () => {
    const m = new THREE.Mesh(makeBoxGeometry(), mat);
    m.castShadow = true;
    group.add(m);
    return m;
  });
  const nonCaster = new THREE.Mesh(makeBoxGeometry(), mat);
  nonCaster.castShadow = false;
  group.add(nonCaster);

  const handle = preShow.reveal(group, { initialBatch: 1, batchSize: 2 });
  assert.deepEqual(
    casters.map(m => m.castShadow),
    [true, false, false, false, false],
  );
  assert.equal(nonCaster.castShadow, false);

  await stepFrame();
  assert.deepEqual(
    casters.map(m => m.castShadow),
    [true, true, true, false, false],
  );

  await stepFrame();
  await handle.done;
  assert.deepEqual(
    casters.map(m => m.castShadow),
    [true, true, true, true, true],
  );
  assert.equal(nonCaster.castShadow, false);

  // Cancel restores immediately.
  const handle2 = preShow.reveal(group, { initialBatch: 0, batchSize: 1 });
  assert.deepEqual(
    casters.map(m => m.castShadow),
    [false, false, false, false, false],
  );
  handle2.cancel();
  assert.deepEqual(
    casters.map(m => m.castShadow),
    [true, true, true, true, true],
  );
  await stepFrame();
  await handle2.done;

  // Overlapping reveal restores prior deferred meshes before re-scanning casters.
  const handle3 = preShow.reveal(group, { initialBatch: 1, batchSize: 1 });
  const handle4 = preShow.reveal(group, { initialBatch: 2, batchSize: 2 });
  assert.deepEqual(
    casters.map(m => m.castShadow),
    [true, true, false, false, false],
  );
  handle4.finish();
  await stepFrame();
  await Promise.all([handle3.done, handle4.done]);
  assert.deepEqual(
    casters.map(m => m.castShadow),
    [true, true, true, true, true],
  );
  preShow.dispose();
});

test('prepare waits for GPU upload fences, yields when shared upload budget is full, and frees sync on abort', async () => {
  const SYNC_GPU_COMMANDS_COMPLETE = 0x9117;
  const SYNC_STATUS = 0x9114;
  const SIGNALED = 0x9119;
  const UNSIGNALED = 0x911a;

  let syncCounter = 0;
  let pollsRemaining = 0;
  const createdSyncs = [];
  const deletedSyncs = [];
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE,
    SYNC_STATUS,
    SIGNALED,
    UNSIGNALED,
    fenceSync() {
      const token = ++syncCounter;
      createdSyncs.push(token);
      pollsRemaining = 2; // stays busy for 2 frames after each fenced upload
      return token;
    },
    getSyncParameter(_sync, param) {
      assert.equal(param, SYNC_STATUS);
      if (pollsRemaining > 0) {
        pollsRemaining--;
        return UNSIGNALED;
      }
      return SIGNALED;
    },
    deleteSync(token) {
      deletedSyncs.push(token);
    },
    flush() {},
  };

  const renderer = { ...mockRenderer(), getContext: () => gl };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  let frames = 0;
  let handOver;
  const painted = async () => {
    frames++;
    handOver.frameDrawn();
  };
  handOver = createHandOver({ painted, frameShare: () => 1000 });
  // Simulate another uploader already filling the current frame's budget before prepare() starts.
  handOver.countHanded(1000);

  const preShow = createPreShow({
    renderer,
    scene,
    camera,
    handOver,
    painted,
    maxBytesPerFrame: 1000,
    maxMeshesPerFrame: 1,
  });

  const group = new THREE.Group();
  group.visible = false;
  const mat = new THREE.MeshStandardMaterial();
  group.add(new THREE.Mesh(makeBoxGeometry(72), mat), new THREE.Mesh(makeBoxGeometry(72), mat));
  scene.add(group);

  await preShow.prepare(group);
  // 1 yield for pre-filled handOver budget + 1 yield + 2 fence waits between the two meshes.
  assert.ok(frames >= 4, `expected shared-budget and fence yields, got ${frames}`);
  assert.equal(createdSyncs.length, 2, 'each heavy/warmed mesh fenced');
  assert.deepEqual(deletedSyncs, createdSyncs, 'every WebGLSync deleted cleanly');

  // Verify AbortSignal deletes any in-flight sync object without leaking.
  const controller = new AbortController();
  const group2 = new THREE.Group();
  group2.visible = false;
  group2.add(new THREE.Mesh(makeBoxGeometry(72), mat), new THREE.Mesh(makeBoxGeometry(72), mat));
  scene.add(group2);
  let abortFrames = 0;
  const abortingPreShow = createPreShow({
    renderer,
    scene,
    camera,
    painted: async () => {
      abortFrames++;
      if (abortFrames === 2) controller.abort(new Error('cancelled-on-fence'));
    },
    maxBytesPerFrame: 1000,
    maxMeshesPerFrame: 1,
  });
  await assert.rejects(() => abortingPreShow.prepare(group2, { signal: controller.signal }), /cancelled-on-fence/);
  assert.equal(deletedSyncs.length, createdSyncs.length, 'sync freed on abort');
  abortingPreShow.dispose();
  preShow.dispose();
});

test('prepare paces custom GPU upload tasks through the shared budget, GPU fence, and onDone hooks', async () => {
  const SYNC_STATUS = 0x9114;
  const SIGNALED = 0x9119;
  const createdSyncs = [];
  const deletedSyncs = [];
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
    SYNC_STATUS,
    SIGNALED,
    fenceSync() {
      const token = { id: createdSyncs.length + 1 };
      createdSyncs.push(token);
      return token;
    },
    getSyncParameter: () => SIGNALED,
    deleteSync: token => deletedSyncs.push(token),
    flush() {},
  };
  const renderer = { ...mockRenderer(), getContext: () => gl };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  let frames = 0;
  let handOver;
  const painted = async () => {
    frames++;
    handOver.frameDrawn();
  };
  handOver = createHandOver({ painted, frameShare: () => 500 });
  const preShow = createPreShow({ renderer, scene, camera, handOver, painted, maxBytesPerFrame: 500 });

  const finished = [];
  const makeTask = (name, total) => {
    let remaining = total;
    return {
      step(maxBytes) {
        const sent = Math.min(remaining, maxBytes);
        remaining -= sent;
        return sent;
      },
      done: () => remaining <= 0,
      onDone: () => finished.push(name),
    };
  };

  const summary = await preShow.prepare([], { uploads: [makeTask('block-a', 800), makeTask('block-b', 400)] });
  assert.equal(summary.bytes, 1200);
  assert.deepEqual(finished, ['block-a', 'block-b']);
  assert.ok(frames >= 3, `expected multi-frame pacing + final fence yield, got ${frames}`);
  assert.ok(createdSyncs.length >= 2, 'marked GPU fence on heavy upload slices');
  assert.deepEqual(deletedSyncs, createdSyncs, 'cleaned up every fence sync');
  preShow.dispose();
});

test('prepare warms each material and layout into every pass target format, culled by that pass or not', async () => {
  const renderer = mockRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const liveTarget = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
  // a mirror's target: same colour format, no multisampling, so its native pipelines are its own
  const mirrorTarget = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  const sameAsLive = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  renderer.setRenderTarget(liveTarget);
  const preShow = createPreShow({
    renderer,
    scene,
    camera,
    target: () => liveTarget,
    passTargets: () => [mirrorTarget, null, sameAsLive],
    painted: async () => {},
  });
  const material = new THREE.MeshStandardMaterial();
  const group = new THREE.Group();
  group.visible = false;
  const a = new THREE.Mesh(makeBoxGeometry(), material),
    b = new THREE.Mesh(makeBoxGeometry(), material);
  a.userData.mirrorBounds = { radius: -1 }; // a pass's own culling plays no part in what is warmed
  group.add(a, b);
  scene.add(group);
  await preShow.prepare(group);
  const warmed = renderer.renders.filter(r => r.drawn[0]?.drawCount === 3);
  assert.equal(warmed.length, 2, 'one warm draw per distinct target format: the scene target and the mirror target');
  assert.notEqual(warmed[0].target, warmed[1].target, 'into two different 1x1 targets');
  assert.equal(warmed[0].target.samples, 4);
  assert.equal(warmed[1].target.samples, 0);
  assert.equal(renderer.renders.length, 3, 'the second mesh, same material and layout, only uploads');
  assert.equal(renderer.getRenderTarget(), liveTarget);

  // with the scene drawn straight to the screen, the mirror's format is still warmed
  const direct = createPreShow({ renderer, scene, camera, passTargets: () => [mirrorTarget], painted: async () => {} });
  renderer.renders.length = 0;
  const c = new THREE.Mesh(makeBoxGeometry(), new THREE.MeshLambertMaterial());
  group.add(c);
  await direct.prepare(c);
  assert.equal(renderer.renders.length, 1);
  assert.equal(renderer.renders[0].drawn[0].drawCount, 3);
  assert.equal(renderer.renders[0].target.samples, 0);
  preShow.dispose();
  direct.dispose();
  for (const t of [liveTarget, mirrorTarget, sameAsLive]) t.dispose();
});

test('what nobody has seen goes to the card nearest first, and each shape once', async () => {
  const scene = new THREE.Scene(),
    sent = [],
    renderer = mockRenderer({}),
    camera = new THREE.PerspectiveCamera();
  renderer.render = shown =>
    shown.traverse(({ geometry }) => {
      const { position } = geometry?.attributes ?? {};
      if (!position?.array || !geometry.name) return;
      sent.push(geometry.name);
      position.onUploadCallback();
    });
  for (const [name, x] of [
    ['far', 900],
    ['near', 5],
    ['kept', 1],
  ]) {
    const geometry = makeBoxGeometry();
    geometry.name = name;
    if (name !== 'kept') cardOnly(geometry);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    mesh.position.x = x;
    scene.add(mesh, new THREE.Mesh(geometry, mesh.material));
  }
  scene.updateMatrixWorld();
  const paint = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = go => setTimeout(go, 0);
  const waits = [],
    ahead = createSentAhead({ renderer, scene, camera, later: (go, ms) => (ms ? waits.push(ms) : go()) }),
    brought = new THREE.Mesh(cardOnly(Object.assign(makeBoxGeometry(), { name: 'waited for' })), new THREE.MeshBasicMaterial());
  brought.visible = false;
  scene.add(brought);
  await ahead.send([brought]);
  ahead.start();
  while (!waits.length) await new Promise(done => setTimeout(done, 1));
  ahead.dispose();
  globalThis.requestAnimationFrame = paint;
  assert.deepEqual(sent, ['waited for', 'near', 'far'], 'what the page reads later is left to it');
  assert.equal(ahead.left(), 0);
});

test('a shape that was drawn and then let go while it waited to be sent is left out, and those after it still go', async () => {
  const renderer = mockRenderer(),
    { render } = renderer,
    onCard = new WeakSet(),
    sent = [],
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    waits = [];
  // as three.js does: what is not on the card is sent from its arrays, whether they are still there or not
  function toCard({ geometry }) {
    if (onCard.has(geometry)) return;
    for (const attribute of Object.values(geometry.attributes)) {
      assert.ok(attribute.array.byteLength);
      attribute.onUploadCallback();
    }
    onCard.add(geometry);
    geometry.addEventListener('dispose', () => onCard.delete(geometry));
    sent.push(geometry.name);
  }
  renderer.render = function (drawnScene, drawnBy) {
    render.call(this, drawnScene, drawnBy);
    for (const { mesh } of this.renders.at(-1).drawn) toCard(mesh);
  };
  const bring = names =>
      names.map(name => {
        const mesh = new THREE.Mesh(cardOnly(Object.assign(makeBoxGeometry(), { name })), new THREE.MeshBasicMaterial());
        mesh.visible = false;
        scene.add(mesh);
        return mesh;
      }),
    drawAndLetGo = mesh => {
      toCard(mesh);
      mesh.removeFromParent();
      mesh.geometry.dispose();
      sent.pop();
    };
  // between two frames of a set that is being sent
  const some = bring(['first', 'gone', 'last']),
    painted = async () => some[1].parent && drawAndLetGo(some[1]),
    preShow = createPreShow({ renderer, scene, camera, painted, maxMeshesPerFrame: 1 });
  await preShow.prepare(some, { warmPipelines: false });
  preShow.dispose();
  assert.deepEqual(sent, ['first', 'last']);
  // and before its turn has come
  sent.length = 0;
  const others = bring(['gone', 'last']),
    ahead = createSentAhead({ renderer, scene, camera, later: go => waits.push(go) }),
    done = ahead.send(others);
  drawAndLetGo(others[0]);
  await done;
  ahead.dispose();
  assert.deepEqual(sent, ['last']);
});
