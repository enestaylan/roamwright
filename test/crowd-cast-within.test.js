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

// Two people standing in the open ahead of the camera, 50 and 60 metres off: both past the rigged tiers, inside the remote
// handover and the shadow frustum, so where each is drawn says only whether it casts.
function standingPair(castWithin) {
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
  });
  const crowds = [];
  registerCrowd(
    crowds,
    [-50, -60].map(az => ({ ax: 0, az, bx: 0, bz: az, sp: 0, ph: 0, s: 1 })),
    [0x665544],
    0,
    0,
    200,
    'city',
    { groundAt: () => 0 },
  );
  const built = batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds);
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 500);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -30);
  camera.updateMatrixWorld();
  createCrowdUpdater({
    camera,
    getTime: () => 1,
    getShadowsEnabled: () => true,
    getLightDir: () => ({ x: 0.4, y: 0.8, z: 0.4 }),
    getSpace: () => ({ id: 'world', ground: () => 0 }),
    ...(castWithin === undefined ? {} : { getCastWithin: () => castWithin }),
    crowds,
    batches,
    visibility: createCrowdVisibility(),
    alarms: createCrowdAlarms(),
    crowdPose,
  }).updateCrowds();
  const counts = [built.distant.count, built.unshadowed.count];
  batches.dropCrowdBatches();
  return counts;
}

test('by default every person in the shadow frustum casts', () => {
  assert.deepEqual(standingPair(), [2, 0]);
});

test('a person past the cast distance is drawn outside the shadow map, one within it still casts', () => {
  assert.deepEqual(standingPair(55), [1, 1]);
  assert.deepEqual(standingPair(20), [0, 2]);
});
