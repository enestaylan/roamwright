import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { farCrowdFigure } from '../geometry/people/crowd-far.js';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { crowdPose } from '../motion/crowds/crowd-pose.js';
import { createCrowdAlarms } from '../motion/crowds/crowd-alarms.js';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { createCrowdUpdater } from '../rendering/people/crowd-update.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';
import { createCrowdVisibility } from '../rendering/people/crowd-visibility.js';
import { createDistrictCondition } from '../runtime/towns/district-condition.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

// People standing in the open straight ahead of the camera at the given distances, batched and drawn once; `updater` and
// `manager` are passed to the updater and the batch manager. Returns the batches as built and drawn.
function standing(distances, { updater = {}, manager = {}, press = false, mass = false, afterFrame } = {}) {
  const scene = new THREE.Scene(),
    { buildBody } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler({
      material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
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
    { tones: [0x665544], x: 0, z: 0, range: 400, kind: 'city', groundAt: () => 0 },
  );
  const fars = [
    farCrowdFigure('distant'),
    farCrowdFigure('remote'),
    ...(press || mass ? [farCrowdFigure('press')] : []),
    ...(mass ? [farCrowdFigure('mass')] : []),
  ];
  const built = batches.buildCrowdBatches(fars, crowds);
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 1000);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -30);
  camera.updateMatrixWorld();
  const { updateCrowds } = createCrowdUpdater({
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
  });
  updateCrowds();
  afterFrame?.(updateCrowds, crowds[0].list, batches, crowds[0]);
  const counts = Object.fromEntries(
    ['distant', 'unshadowed', 'remote', 'remoteUnshadowed', 'press', 'pressUnshadowed', 'mass', 'massUnshadowed'].map(name => [
      name,
      built[name].count,
    ]),
  );
  const shape = {
    counts,
    farPress: built.farPress,
    farMass: built.farMass,
    pressRows: built.press.capacity,
    massRows: built.mass.capacity,
    people: built.people,
  };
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
  assert.equal(plain.farMass, false);
  assert.equal(plain.counts.remoteUnshadowed, 3);
  assert.equal(plain.counts.pressUnshadowed, 3, 'the press handles stand for the remote batches when no press pair is made');
  assert.equal(plain.counts.massUnshadowed, 3, 'the mass handles fall back to press/remote when no mass pair is made');
});

test('with farMass enabled, distant remote ranks past massFrom route to the minimal mass batch', () => {
  const far = standing([110, 140, 200, 280], {
    manager: { farPress: true, farMass: true },
    updater: { getPressFrom: () => 125, getMassFrom: () => 180, getCastWithin: () => 0 },
    press: true,
    mass: true,
  });
  assert.equal(far.farPress, true);
  assert.equal(far.farMass, true);
  assert.equal(far.massRows, far.people);
  assert.equal(far.counts.remoteUnshadowed, 1);
  assert.equal(far.counts.pressUnshadowed, 1);
  assert.equal(far.counts.massUnshadowed, 2);
});

test('getMassEvery reuses distant Crowd mass GPU buffers across paced frames and refreshes on cadence', () => {
  standing([200, 260], {
    manager: { farPress: true, farMass: true },
    updater: { getPressFrom: () => 120, getMassFrom: () => 160, getMassEvery: () => 3, getCastWithin: () => 0 },
    press: true,
    mass: true,
    afterFrame(update, _members, batches) {
      const massMesh = batches.batches.massUnshadowed.mesh;
      const v0 = massMesh.instanceMatrix.version;
      assert.equal(massMesh.count, 2);
      update();
      assert.equal(massMesh.instanceMatrix.version, v0, 'skips dynamic VBO upload on paced frame 1');
      assert.equal(massMesh.count, 2, 'keeps drawing all distant mass instances');
      update();
      assert.equal(massMesh.instanceMatrix.version, v0, 'skips dynamic VBO upload on paced frame 2');
      update();
      assert.equal(massMesh.instanceMatrix.version, v0 + 1, 're-uploads on refresh cadence frame 3');
    },
  });
});

test('light poses alternate only while their packed rows belong to the same visible people', () => {
  let stagger = false,
    time = 1;
  const sampled = [];
  standing([5, 30, 32, 34], {
    updater: {
      getTime: () => time,
      getStaggerLightPoses: () => stagger,
      crowdPose: (g, variant, row, motion, data) => {
        sampled.push(g.row);
        crowdPose(g, variant, row, motion, data);
      },
    },
    afterFrame(update, members, batches) {
      function frame(dt = 1 / 60) {
        time += dt;
        sampled.length = 0;
        update();
        return [...sampled];
      }
      assert.deepEqual(frame(), [0, 1, 2, 3], 'default poses every tier every frame');
      stagger = true;
      assert.deepEqual(frame(), [0, 1, 2, 3], 'first enabled frame seeds every row');
      const first = frame();
      const next = frame();
      assert.deepEqual(new Set([first.join(), next.join()]), new Set(['0,1,3', '0,2']));
      assert.equal(batches.batches.variants[0].lod[2].count, 3, 'all light bodies still draw');

      members[0].ax = members[0].bx = 500;
      assert.deepEqual(frame(), [1, 2, 3], 'removing the first person changes every packed row owner');
      assert.deepEqual(frame(0.2), [1, 2, 3], 'refresh all poses after a gap in updates');
      assert.deepEqual(frame(-2), [1, 2, 3], 'refresh on a backwards seek');
      stagger = false;
      assert.deepEqual(frame(), [1, 2, 3], 'switching the preset restores full pose rate immediately');
    },
  });
});

test('getMaxRigged smoothly tightens crowd detail distance when dense ranks exceed the rigged budget', () => {
  let maxRigged = 3;
  const distances = [8, 14, 20, 26, 32, 38];
  standing(distances, {
    updater: { getMaxRigged: () => maxRigged },
    afterFrame(update, _members, batches) {
      for (let i = 0; i < 6; i++) update();
      const rigged = batches.batches.variants[0].lod.reduce((sum, b) => sum + b.count, 0);
      assert.ok(rigged < distances.length && rigged >= 1, `expected rigged count tightened below ${distances.length}, got ${rigged}`);
      assert.equal(
        rigged +
          batches.batches.distant.count +
          batches.batches.unshadowed.count +
          batches.batches.remote.count +
          batches.batches.remoteUnshadowed.count,
        distances.length,
        'every member remains drawn',
      );
      maxRigged = Infinity;
      update();
      const restored = batches.batches.variants[0].lod.reduce((sum, b) => sum + b.count, 0);
      assert.equal(restored, distances.length, 'removing the budget restores full rigged distance immediately');
    },
  });
});

test('a vacant district clears paced mass rows and skips all poses even on the first empty frame', () => {
  const condition = createDistrictCondition({ phases: [{ at: 8, occupancy: 0 }] });
  let poses = 0;
  standing([5, 200], {
    manager: { farPress: true, farMass: true },
    mass: true,
    updater: {
      getMassEvery: () => 12,
      getMassFrom: () => 160,
      getCastWithin: () => 0,
      isGateOpen: condition.isGateOpen,
      crowdPose(...args) {
        poses++;
        crowdPose(...args);
      },
    },
    afterFrame(update, _members, batches, group) {
      condition.bindCrowd(group, 0.25);
      const mesh = batches.batches.massUnshadowed.mesh;
      assert.equal(mesh.count, 1);
      assert.equal(poses, 1);
      condition.sample(8);
      update();
      assert.equal(mesh.count, 0);
      update();
      assert.equal(poses, 1);
      condition.sample(0);
      update();
      assert.equal(poses, 2);
      assert.equal(mesh.count, 1);
    },
  });
});
