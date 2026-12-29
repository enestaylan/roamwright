import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { farCrowdArrays, farCrowdFigure } from '../geometry/people/crowd-far.js';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { CROWD_PRESS_DEFAULTS, markCrowdPress } from '../motion/crowds/crowd-press.js';
import { crowdPose } from '../motion/crowds/crowd-pose.js';
import { createCrowdAlarms } from '../motion/crowds/crowd-alarms.js';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { createCrowdUpdater } from '../rendering/people/crowd-update.js';
import { crowdLens, crowdLevel } from '../rendering/people/crowd-levels.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';
import { createCrowdVisibility } from '../rendering/people/crowd-visibility.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

function createTestCrowdHarness() {
  const { buildBody } = createFigureBuilder();
  const { assembleFigure } = createFigureAssembler({
    material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
  });
  return {
    buildBody,
    buildFig: (look, seed, _near, bodies) => {
      const far = bodies?.[0] || buildBody(look, seed, 1);
      return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
    },
  };
}

test('press far crowd geometry is lighter than remote and keeps valid crowd attributes', () => {
  const remoteArr = farCrowdArrays('remote');
  const pressArr = farCrowdArrays('press');
  assert.ok(pressArr.index.length > 0);
  assert.ok(pressArr.index.length / 3 <= 140, `expected <= 140 tris, got ${pressArr.index.length / 3}`);
  assert.ok(pressArr.index.length < remoteArr.index.length * 0.55, 'about half of what a remote figure has');
  const pressGeo = farCrowdFigure('press');
  assert.equal(pressGeo.attributes.position.count, pressArr.position.length / 3);
  assert.ok(pressGeo.attributes.aPalette && pressGeo.attributes.aJoints && pressGeo.attributes.aWeight);
  pressGeo.dispose();

  const massArr = farCrowdArrays('mass');
  assert.ok(massArr.index.length > 0);
  assert.ok(massArr.index.length / 3 <= 30, `expected <= 30 tris for mass silhouette, got ${massArr.index.length / 3}`);
  assert.ok(massArr.index.length < pressArr.index.length / 3);
  const massGeo = farCrowdFigure('mass');
  assert.equal(massGeo.attributes.position.count, massArr.position.length / 3);
  assert.ok(massGeo.attributes.aPalette && massGeo.attributes.aJoints && massGeo.attributes.aWeight);
  massGeo.dispose();
});

test('markCrowdPress classifies radial gatherings, linear ranks, and flat tiers', () => {
  const radial = [
    { ax: 5, az: 0 },
    { ax: 12, az: 0 },
    { ax: 20, az: 0 },
    { ax: 30, az: 0 },
  ];
  markCrowdPress(radial, { center: [0, 0], frontRadius: 8, deepRadius: 15, shadow: false, shadowFromRadius: 28 });
  assert.deepEqual(
    radial.map(m => [m.press, m.pressShadow]),
    [
      [CROWD_PRESS_DEFAULTS.open, true],
      [CROWD_PRESS_DEFAULTS.front, true],
      [CROWD_PRESS_DEFAULTS.deep, false],
      [CROWD_PRESS_DEFAULTS.deep, true],
    ],
  );

  const ranks = [
    { ax: 0, az: 2 },
    { ax: 0, az: 6 },
    { ax: 0, az: 14 },
    { ax: 0, az: 24 },
  ];
  markCrowdPress(ranks, { origin: [0, 0], axis: [0, 1], frontDepth: 3, deepDepth: 8, shadow: false, shadowFromDepth: 20 });
  assert.deepEqual(
    ranks.map(m => [m.press, m.pressShadow]),
    [
      [0, true],
      [1, true],
      [2, false],
      [2, true],
    ],
  );

  const flat = [{ ax: 0, az: 0 }];
  markCrowdPress(flat, { tier: 2, shadow: false });
  assert.equal(flat[0].press, 2);
  assert.equal(flat[0].pressShadow, false);
  const figure = new CrowdFigure(flat[0]);
  assert.equal(figure.press, 2);
  assert.equal(figure.pressShadow, false);
  assert.equal(new CrowdFigure().press, 0);
  assert.equal(new CrowdFigure().pressShadow, true);
});

test('crowd batches allocate press meshes only when needed and route press members by depth', () => {
  const scene = new THREE.Scene();
  const { buildBody, buildFig } = createTestCrowdHarness();
  const batches = createCrowdBatches({
    scene,
    buildFigure: buildFig,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: () => 0,
  });

  // Without press members, passing three far figures allocates no press batches.
  const openCrowds = [];
  registerCrowd(openCrowds, [{ ax: 0, az: -5, bx: 0, bz: -5, sp: 0, ph: 0, s: 1 }], {
    tones: [0x665544],
    x: 0,
    z: 0,
    range: 200,
    kind: 'city',
    groundAt: () => 0,
  });
  const openBuilt = batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote'), farCrowdFigure('press')], openCrowds);
  assert.equal(openBuilt.press, openBuilt.remote);
  assert.ok(!openBuilt.batches.some(b => b.mesh.name === 'Crowd press'));

  // Somebody seen whose look is not made yet is waited for until their own body stands.
  assert.equal(batches.looksWanted(), false);
  batches.wantLook(openBuilt.variants[0]);
  assert.equal(batches.looksWanted(), true);
  batches.raiseWantedLook();
  assert.equal(batches.looksWanted(), false);
  assert.ok(openBuilt.variants[0].lod.length > 0);

  // With press members, press batches are allocated without depth-first prepass and receive deep/distant press members.
  const crowds = [];
  const members = [
    { ax: 0, az: -5, bx: 0, bz: -5, sp: 0, ph: 0, s: 1, press: 0, pressShadow: true }, // close open -> near LOD
    { ax: 0, az: -5, bx: 0, bz: -5, sp: 0, ph: 0, s: 1, press: 1, pressShadow: true }, // close press-1 -> near LOD
    { ax: 0, az: -30, bx: 0, bz: -30, sp: 0, ph: 0, s: 1, press: 1, pressShadow: true }, // mid press-1 -> press shadowed
    { ax: 0, az: -20, bx: 0, bz: -20, sp: 0, ph: 0, s: 1, press: 2, pressShadow: false }, // deep press unshadowed -> pressUnshadowed
    { ax: 0, az: -22, bx: 0, bz: -22, sp: 0, ph: 0, s: 1, press: 2, pressShadow: true }, // deep press rim -> press shadowed
    { ax: 0, az: -5, bx: 0, bz: -5, sp: 0, ph: 0, s: 1, press: 2, pressShadow: true }, // very close press-2 -> remote shadowed
  ];
  registerCrowd(crowds, members, { tones: [0x665544], x: 0, z: 0, range: 200, kind: 'city', groundAt: () => 0 });
  const built = batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote'), farCrowdFigure('press')], crowds);
  assert.equal(built.press.mesh.name, 'Crowd press');
  assert.equal(built.press.first, null);
  assert.equal(built.pressUnshadowed.mesh.name, 'Crowd press outside shadow map');
  assert.equal(built.pressUnshadowed.first, null);

  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 500);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -30);
  camera.updateMatrixWorld();

  const updater = createCrowdUpdater({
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
  });
  updater.updateCrowds();

  assert.equal(built.press.count, 2); // mid press-1 + deep press rim
  assert.equal(built.pressUnshadowed.count, 1); // deep press interior
  assert.equal(built.remote.count, 1); // very close press-2 promoted to remote
  assert.equal(built.variants[0].lod[0].count, 2); // close open + close press-1
  batches.dropCrowdBatches();
});

test('crowdLevel hands a person over at the crowds’ distances, nearer by the preset’s crowd detail', () => {
  const at = (m, scale, previous = 0) => crowdLevel(m * m, previous, 1, scale);
  assert.deepEqual(
    [5, 12, 30, 45].map(m => at(m, 1)),
    [3, 2, 1, 0],
    'near, medium, light, beyond',
  );
  assert.deepEqual(
    [5, 12, 30].map(m => at(m, 0.55)),
    [2, 1, 0],
    'a phone’s crowd detail brings each nearer',
  );
  assert.equal(at(16, 1, 2), 2, 'held medium within its slack');
  assert.equal(at(16, 1, 1), 1, 'and light where it was light');
  assert.equal(crowdLens(new THREE.PerspectiveCamera(68)), 1, 'the crowds’ own view is unit magnification');
});
