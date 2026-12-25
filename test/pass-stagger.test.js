import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFarShadow } from '../rendering/shadows/far-shadow.js';
import { createSkyOcclusion } from '../rendering/light/sky-occlusion.js';
import { createHeightProbe } from '../rendering/land/height-probe.js';

test('createFarShadow.update returns whether it scheduled a redraw and respects defer after the first bake', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 20, 0);
  const direction = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  const far = createFarShadow({
    scene,
    camera,
    direction,
    ground: () => 0,
    config: {
      range: 400,
      lead: 0.4,
      step: 50,
      turn: Math.cos((0.25 * Math.PI) / 180),
      every: 2,
      lift: 1000,
      back: 1000,
      above: 80,
      bias: 1,
      normalBias: 2,
    },
    mapSize: 512,
  });

  // Initial bake runs even if defer is true so the opening frame always has far shadows.
  assert.equal(far.update(0.016, { defer: true }), true);
  assert.equal(far.update(0.016), false);

  // After jumping past step, defer skips one frame and runs on the next.
  camera.position.set(500, 20, 0);
  assert.equal(far.update(0.016, { defer: true }), false);
  assert.equal(far.update(0.016, { defer: false }), true);
  let renders = 0;
  const otherLight = { shadow: { autoUpdate: true, needsUpdate: true } };
  let otherAutoDuringRender = null;
  let lastTarget = undefined;
  const sceneRT = { id: 'sceneRT' };
  const fakeRenderer = {
    autoClear: true,
    getRenderTarget: () => null,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    getViewport: target => target.set(0, 0, 800, 600),
    setViewport: () => {},
    setRenderTarget: target => {
      if (target) lastTarget = target;
    },
    render: () => {
      renders++;
      otherAutoDuringRender = otherLight.shadow.autoUpdate;
    },
  };
  assert.equal(far.renderShadow(fakeRenderer, [otherLight], sceneRT), true);
  assert.equal(renders, 1);
  assert.equal(lastTarget, sceneRT);
  assert.equal(otherAutoDuringRender, false);
  assert.equal(otherLight.shadow.autoUpdate, true);
  assert.equal(far.renderShadow(fakeRenderer, [otherLight], sceneRT), false);
  assert.equal(far.update(0.016), false);
  far.dispose();
});

test('createFarShadow.renderShadow applies layer and exclude filters and restores castShadow', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.layers.enable(1);
  const coarse = new THREE.Mesh();
  coarse.castShadow = true;
  const small = new THREE.Mesh();
  small.castShadow = true;
  small.userData.tiny = true;
  scene.add(coarse, small);
  const far = createFarShadow({
    scene,
    camera,
    direction: new THREE.Vector3(0.4, 0.8, 0.4).normalize(),
    ground: () => 0,
    config: { range: 400, lead: 0.4, step: 50, turn: 0.9999, every: 2, lift: 1000, back: 1000, above: 80, bias: 1, normalBias: 2 },
    mapSize: 512,
    layers: 0,
    exclude: object => !!object.userData.tiny,
  });
  assert.equal(far.light.shadow.camera.userData.farShadow, true);
  far.update(0.016);
  let renderedMask = null;
  let smallCastDuringRender = null;
  const renderer = {
    autoClear: true,
    shadowMap: { enabled: true },
    getRenderTarget: () => null,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    getViewport: target => target.set(0, 0, 800, 600),
    setViewport: () => {},
    setRenderTarget: () => {},
    render: (_sc, cam) => {
      renderedMask = cam.layers.mask;
      smallCastDuringRender = small.castShadow;
    },
  };
  assert.equal(far.renderShadow(renderer), true);
  assert.equal(renderedMask, 1, 'far shadow pass draws layer 0 only');
  assert.equal(smallCastDuringRender, false, 'excluded mesh castShadow disabled during far pass');
  assert.equal(small.castShadow, true, 'excluded mesh castShadow restored after far pass');
  assert.equal(coarse.castShadow, true);
  // Disabled shadowMap skips rendering
  far.light.shadow.needsUpdate = true;
  renderer.shadowMap.enabled = false;
  assert.equal(far.renderShadow(renderer), false);
  far.dispose();
});

test('createSkyOcclusion.update defers after first bake and reports isPending between heights and openness passes', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 10, 0);
  let renders = 0;
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => null,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget: () => {},
    getClearColor: target => target.setHex(0),
    getClearAlpha: () => 1,
    setClearColor: () => {},
    clear: () => {},
    render: () => void renders++,
  };
  const uniforms = {
    uSkyOpen: { value: null },
    uSkyR: { value: new THREE.Vector4() },
    uSkyOn: { value: 0 },
  };
  const sky = createSkyOcclusion({
    renderer,
    scene,
    camera,
    uniforms,
    config: { half: 64, size: 64, step: 12, every: 4, above: 200, depth: 400 },
    samples: [1, 2],
    ground: () => 0,
    strength: () => 1,
    occludes: () => true,
  });

  // First call bakes both heights and openness immediately.
  assert.equal(sky.update(0.016, { defer: true }), true);
  assert.equal(renders, 2);
  assert.equal(sky.isPending(), false);

  // Moving past step with defer skips the pass; next frame draws heights and marks isPending().
  camera.position.set(200, 10, 0);
  assert.equal(sky.update(0.016, { defer: true }), false);
  assert.equal(sky.isPending(), false);

  assert.equal(sky.update(0.016, { defer: false }), true);
  assert.equal(renders, 3);
  assert.equal(sky.isPending(), true);

  // Openness pass also respects defer, then completes on the next frame.
  assert.equal(sky.update(0.016, { defer: true }), false);
  assert.equal(sky.isPending(), true);
  assert.equal(sky.update(0.016, { defer: false }), true);
  assert.equal(renders, 4);
  assert.equal(sky.isPending(), false);
  sky.dispose();
});

test('createHeightProbe.warm uses custom compiled function instead of renderer.compileAsync when provided', async () => {
  const scene = new THREE.Scene();
  let compileAsyncCalls = 0;
  let compiledCalls = 0;
  const renderer = {
    getContext: () => ({}),
    getRenderTarget: () => null,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget: () => {},
    compileAsync: async () => void compileAsyncCalls++,
  };
  const probe = createHeightProbe(renderer, scene, { queryResult: true });
  await probe.warm(
    scene,
    () => Promise.resolve(),
    async () => void compiledCalls++,
  );
  assert.equal(compiledCalls, 1);
  assert.equal(compileAsyncCalls, 0);
  probe.dispose();
});

test('createHeightProbe query reduction uses two separable 1D passes before occlusion bit queries', async () => {
  const scene = new THREE.Scene();
  const draws = [];
  let currentTarget = null;
  let shaderSource = '';
  const gl = {
    ANY_SAMPLES_PASSED: 1,
    QUERY_RESULT_AVAILABLE: 2,
    QUERY_RESULT: 3,
    createQuery: () => ({}),
    beginQuery: () => {},
    endQuery: () => {},
    flush: () => {},
    isContextLost: () => false,
    getQueryParameter: (_q, p) => (p === 2 ? true : 0),
    deleteQuery: () => {},
  };
  const renderer = {
    autoClear: true,
    shadowMap: { autoUpdate: true, needsUpdate: false },
    getContext: () => gl,
    getRenderTarget: () => currentTarget,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    getClearAlpha: () => 1,
    getClearColor: c => c,
    setClearColor: () => {},
    clear: () => {},
    setRenderTarget: target => {
      currentTarget = target;
    },
    render: drawScene => {
      const quad = drawScene.children[0];
      if (quad?.material?.uniforms?.axis !== undefined) {
        shaderSource = quad.material.fragmentShader;
        draws.push({
          w: currentTarget?.width,
          h: currentTarget?.height,
          mask: quad.material.uniforms.mask.value,
          axis: quad.material.uniforms.axis.value,
        });
      }
    },
  };
  const probe = createHeightProbe(renderer, scene, { size: 32, queryResult: true });
  await probe.measure(0, 0, 0, 10);
  assert.equal(draws.length, 26); // 2 separable reduction passes + 24 bit queries
  assert.deepEqual(draws[0], { w: 32, h: 1, mask: 0, axis: 0 });
  assert.deepEqual(draws[1], { w: 1, h: 1, mask: 0, axis: 1 });
  assert.equal((shaderSource.match(/\bfor\s*\(/g) ?? []).length, 1);
  probe.dispose();
});

test('cell-lod endUpdate respects deferImpostors and flushImpostors packs deferred dirty batches', async () => {
  const { endUpdate, flushImpostors } = await import('../rendering/batches/cell-lod-shown.js');
  let committed = 0;
  const batch = {
    setFromMatrix: () => {},
    commit: () => void committed++,
  };
  const lod = {
    table: { tex: null },
    view: { changed: false },
    batches: [],
    compact: true,
    dirty: new Uint8Array(0),
    impostorBatches: [batch],
    impostorMembers: [[]],
    impDirty: new Uint8Array([1]),
    hasSnapshot: false,
  };
  endUpdate(lod, true);
  assert.equal(committed, 0);
  assert.equal(lod.impDirty[0], 1);
  flushImpostors(lod);
  assert.equal(committed, 1);
  assert.equal(lod.impDirty[0], 0);
});
