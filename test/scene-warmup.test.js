// The programs and the pipelines of a scene, made in one before its first frame.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createSceneWarmup } from '../rendering/loading/scene-warmup.js';

// a card that has passed every fence as soon as it is asked
const PASSED = {
  fenceSync: () => ({}),
  clientWaitSync: () => 0x911c,
  deleteSync() {},
  flush() {},
  TIMEOUT_EXPIRED: 0x911a,
  WAIT_FAILED: 0x911d,
};

/** A warm-up whose compiles only write down what they were asked for. */
function warming(more = {}) {
  const asked = [],
    scene = new THREE.Scene(),
    particles = new THREE.Scene(),
    names = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    nameOf = root => ({ [scene.id]: 'scene', [particles.id]: 'particles', [names.id]: 'names' })[root.id] ?? 'house',
    write =
      what =>
      async (...given) =>
        void asked.push(given[0] ? `${what} ${nameOf(given[0])}` : what);
  let into = null;
  const warm = createSceneWarmup({
    ...{ scene, camera, inPicture: [particles], onScreen: [names] },
    renderer: { info: { programs: [] }, setRenderTarget: to => (into = to), getContext: () => PASSED },
    shaders: {
      ...{ compiled: write('compiled'), compiledPaced: write('compiled'), compiledInTurn: write('in turn') },
      ...{ warmShadowPass: write('shadow of'), warmPostPasses: write('passes') },
    },
    putToUse: async () => {},
    useProgram() {},
    ...more,
  });
  return { asked, scene, warm, into: () => into };
}

test('the scene, its particles, its names and its shadows are compiled before the first frame; what comes later one by one', async () => {
  const { asked, warm, into } = warming({ beside: () => [asked.push('sky')], after: () => asked.push('last') });
  await warm.beginWarm();
  await warm.finishPipelineWarmup();
  assert.deepEqual(asked, ['sky', 'compiled scene', 'compiled particles', 'compiled names', 'shadow of scene', 'last']);
  assert.equal(into(), null);
  await warm.warmShaders();
  asked.length = 0;
  await warm.warmShaders(new THREE.Group());
  assert.deepEqual(asked, ['sky', 'in turn house', 'shadow of house']);
});

test('the passes are compiled where there are any, and their own scene with the picture', async () => {
  const maskScene = new THREE.Scene(),
    { asked, warm } = warming({ post: { on: true, composer: { renderTarget2: {} }, sceneRT: {}, maskScene } });
  await warm.beginWarm();
  warm.stopPipelineWarmup();
  assert.ok(asked.includes('passes'));
  assert.equal(asked.filter(what => what === 'compiled house').length, 1);
});

test('what is drawn once before the first frame is, and nothing is handed over after it', async () => {
  let finished = 0;
  const { warm } = warming({ finish: () => finished++ });
  warm.onLinked(); // before anything was asked for
  assert.equal(warm.warmPipelines(), 0);
  await warm.finishPipelineWarmup();
  assert.equal(finished, 1);
  assert.equal(warm.pipelinesBusy(), false);
});
