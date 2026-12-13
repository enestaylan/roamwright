import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { farCrowdFigure } from '../geometry/crowd-far.js';
import { createCrowdLookBuilder } from '../geometry/crowd-look.js';
import { createFigureBuilder } from '../geometry/figure-body.js';
import { crowdPose } from '../motion/crowd-pose.js';
import { createCrowdAlarms } from '../motion/crowd-alarms.js';
import { createCrowdBatches } from '../rendering/crowd-batches.js';
import { createCrowdUpdater, registerCrowd } from '../rendering/crowd-update.js';
import { createCrowdVisibility } from '../rendering/crowd-visibility.js';
import { createFigureAssembler } from '../rendering/figure-skeleton.js';

// People standing in the open straight ahead of the camera at the given distances, batched and drawn once; `updater` and
// `manager` are passed to the updater and the batch manager. Returns the batches as built and drawn.
function standing(distances, { updater = {}, manager = {}, press = false } = {}) {
  const scene = new THREE.Scene(),
    { buildBody, kit } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler({
      material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
      holds: kit.holds,
    });
  const batches = createCrowdBatches({
    scene,
    buildFigure: (look, seed, _near, bodies) => {
      const far = bodies?.[0] || buildBody(look, seed, 1);
      return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
    },
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: () => 0,
    ...manager,
  });
  const crowds = [];
  registerCrowd(
    crowds,
    distances.map(metres => ({ ax: 0, az: -metres, bx: 0, bz: -metres, sp: 0, ph: 0, s: 1 })),
    [0x665544],
    0,
    0,
    400,
    'city',
    { groundAt: () => 0 },
  );
  const fars = [farCrowdFigure('distant'), farCrowdFigure('remote'), ...(press ? [farCrowdFigure('press')] : [])];
  const built = batches.buildCrowdBatches(fars, crowds);
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 1000);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -30);
  camera.updateMatrixWorld();
  createCrowdUpdater({
    camera,
    getTime: () => 1,
    getShadowsEnabled: () => true,
    getLightDir: () => ({ x: 0.4, y: 0.8, z: 0.4 }),
    getSpace: () => ({ id: 'world', ground: () => 0 }),
    crowds,
    batches,
    visibility: createCrowdVisibility(),
    alarms: createCrowdAlarms(),
    crowdPose,
    ...updater,
  }).updateCrowds();
  const counts = Object.fromEntries(
    ['distant', 'unshadowed', 'remote', 'remoteUnshadowed', 'press', 'pressUnshadowed'].map(name => [name, built[name].count]),
  );
  const shape = { counts, farPress: built.farPress, pressRows: built.press.capacity, people: built.people };
  batches.dropCrowdBatches();
  return shape;
}

// Two people 50 and 60 metres off: past the rigged tiers, inside the remote handover and the shadow frustum, so where each is
// drawn says only whether it casts.
const castPair = castWithin => {
  const { counts } = standing([50, 60], castWithin === undefined ? {} : { updater: { getCastWithin: () => castWithin } });
  return [counts.distant, counts.unshadowed];
};

test('by default every person in the shadow frustum casts', () => {
  assert.deepEqual(castPair(), [2, 0]);
});

test('a person past the cast distance is drawn outside the shadow map, one within it still casts', () => {
  assert.deepEqual(castPair(55), [1, 1]);
  assert.deepEqual(castPair(20), [0, 2]);
});

test('with the press pair held for everyone, a remote person past the press distance is drawn in the press form', () => {
  // remote from 100 metres; outside the shadow distance so each lands in its unshadowed batch
  const far = standing([110, 160, 220], {
    manager: { farPress: true },
    updater: { getPressFrom: () => 150, getCastWithin: () => 0 },
    press: true,
  });
  assert.equal(far.farPress, true);
  assert.equal(far.pressRows, far.people, 'a row for every member');
  assert.equal(far.counts.remoteUnshadowed, 1);
  assert.equal(far.counts.pressUnshadowed, 2);
});

test('without the press pair held for everyone the press distance is ignored, and no press batch is made', () => {
  const plain = standing([110, 160, 220], { updater: { getPressFrom: () => 150, getCastWithin: () => 0 }, press: true });
  assert.equal(plain.farPress, false);
  assert.equal(plain.counts.remoteUnshadowed, 3);
  assert.equal(plain.counts.pressUnshadowed, 3, 'the press handles stand for the remote batches when no press pair is made');
});
