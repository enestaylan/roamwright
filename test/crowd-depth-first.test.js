import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { farCrowdFigure } from '../geometry/people/crowd-far.js';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { crowdPose } from '../motion/crowds/crowd-pose.js';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';
import { CROWD_DEPTH_FIRST_ORDER, createCrowdBatch, flushCrowdBatch, growCrowdBatch } from '../rendering/people/crowd-skinning.js';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

test('a batch given a silent colour material draws its depth first from the same instances', () => {
  const scene = new THREE.Scene(),
    geometry = new THREE.BoxGeometry(1, 1, 1),
    colour = new THREE.MeshBasicMaterial(),
    silent = new THREE.MeshBasicMaterial({ colorWrite: false }),
    casting = [new THREE.MeshDepthMaterial(), new THREE.MeshDistanceMaterial()];
  const { mesh, first } = createCrowdBatch(scene, geometry, {
    name: 'Soldiers',
    capacity: 8,
    material: colour,
    casting,
    depthFirst: silent,
  });
  assert.equal(first.material, silent);
  assert.equal(first.name, 'Soldiers depth first');
  assert.equal(first.parent, scene);
  assert.equal(first.geometry, mesh.geometry);
  assert.equal(first.geometry.getAttribute('aCrowdRows'), mesh.geometry.getAttribute('aCrowdRows'));
  assert.equal(first.instanceMatrix, mesh.instanceMatrix);
  assert.equal(first.renderOrder, CROWD_DEPTH_FIRST_ORDER);
  assert.ok(first.renderOrder < mesh.renderOrder);
  const mirrorCam = new THREE.PerspectiveCamera(),
    mainCam = new THREE.PerspectiveCamera();
  mainCam.layers.enable(RENDER_LAYERS.unmirrored);
  assert.equal(first.layers.test(mirrorCam.layers), false, 'depth-first prepass is excluded from planar mirror layer 0');
  assert.equal(first.layers.test(mainCam.layers), true, 'depth-first prepass stays enabled for the main camera');
  assert.equal(first.castShadow, false);
  assert.equal(first.receiveShadow, mesh.receiveShadow);
  assert.equal(first.customDepthMaterial, undefined);
  assert.equal(first.count, 0);

  batchFollows(mesh, first);
  assert.equal(createCrowdBatch(scene, geometry, { name: 'Bare', capacity: 8, material: colour, casting }).first, null);
});

function batchFollows(mesh, first) {
  const count = 5;
  mesh.count = count;
  flushCrowdBatch({ mesh, first, rows: mesh.geometry.getAttribute('aCrowdRows'), count, shadow: null, shadowRows: null });
  assert.equal(first.count, count);
  assert.equal(first.visible, true);
  assert.equal(mesh.visible, true);
  flushCrowdBatch({ mesh, first, rows: mesh.geometry.getAttribute('aCrowdRows'), count, shadow: null, shadowRows: null }, false);
  assert.equal(first.count, 0);
  assert.equal(first.visible, false);
  assert.equal(mesh.visible, true);
  flushCrowdBatch({ mesh, first, rows: mesh.geometry.getAttribute('aCrowdRows'), count: 0, shadow: null, shadowRows: null });
  assert.equal(first.count, 0);
  assert.equal(first.visible, false);
}

test('every crowd batch draws its depth first with its own program and no colour writes', () => {
  const scene = new THREE.Scene();
  const { buildBody } = createFigureBuilder();
  const { assembleFigure } = createFigureAssembler({
    material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
  });
  const batches = createCrowdBatches({
    scene,
    createFarMaterial: () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    buildFigure: (look, seed, _near, bodies) => {
      const far = bodies?.[0] || buildBody(look, seed, 1);
      return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
    },
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: () => 0, // every member wears the first look, whose three levels are raised as the batches are built
  });
  const crowds = [];
  registerCrowd(crowds, [{ ax: -2, az: 0, bx: 4, bz: 0, sp: 1.2, ph: 0.5, s: 1, role: 'walk' }], {
    tones: [0x884433],
    x: 0,
    z: 0,
    range: 120,
    kind: 'city',
    groundAt: () => 0,
  });
  batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds);
  const made = batches.batches.batches;
  assert.deepEqual(made.map(({ mesh }) => mesh.name).sort(), [
    'Crowd distant',
    'Crowd distant outside shadow map',
    'Crowd remote',
    'Crowd remote outside shadow map',
    'Crowd walker light',
    'Crowd walker medium',
    'Crowd walker near',
  ]);
  for (const { mesh, first } of made) {
    assert.ok(first, mesh.name);
    assert.equal(first.parent, scene);
    assert.equal(first.name, mesh.name + ' depth first');
    assert.equal(first.geometry, mesh.geometry);
    assert.equal(first.instanceMatrix, mesh.instanceMatrix);
    assert.equal(first.renderOrder, CROWD_DEPTH_FIRST_ORDER);
    assert.equal(first.castShadow, false);
    assert.equal(first.material.colorWrite, false);
    assert.ok(first.material.isMeshBasicMaterial, 'depth-first prepass uses lightweight MeshBasicMaterial');
    assert.ok(first.material.customProgramCacheKey().endsWith(':depth-first'));
    assert.notEqual(first.material, mesh.material);
  }
  const silent = batches.crowdMaterial('colour', null, false),
    colour = batches.crowdMaterial();
  assert.equal(batches.crowdMaterial('colour', null, false), silent);
  assert.equal(silent.colorWrite, false);
  assert.equal(silent.side, THREE.FrontSide);
  assert.equal(colour.side, THREE.DoubleSide);
  const near = made.find(b => b.mesh.name === 'Crowd walker near');
  const far = made.find(b => b.mesh.name === 'Crowd distant');
  assert.equal(far.first.material.side, THREE.DoubleSide);
  for (const batch of [near, far]) {
    batch.count = 1;
    flushCrowdBatch(batch, true);
    assert.equal(batch.mesh.renderOrder, batch === near ? 1 : 0);
    flushCrowdBatch(batch, false);
    assert.equal(batch.mesh.renderOrder, 0);
  }
  checkLargeColourDraw(scene, near);
  assert.ok(silent.isMeshBasicMaterial);
  assert.equal(colour.colorWrite, true);
  assert.ok(colour.isMeshStandardMaterial, 'rigged near crowd uses createColourMaterial');
  assert.ok(
    made.find(b => b.mesh.name === 'Crowd distant').mesh.material.isMeshLambertMaterial,
    'distant walk crowd uses createFarMaterial',
  );
  assert.ok(made.find(b => b.mesh.name === 'Crowd remote').mesh.material.isMeshLambertMaterial, 'remote walk crowd uses createFarMaterial');
  assert.equal(silent.customProgramCacheKey().endsWith(':crowd-rig:depth-first'), true);
  for (const mat of [silent, colour, made.find(b => b.mesh.name === 'Crowd distant').mesh.material]) {
    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\n#include <color_vertex>\n#include <beginnormal_vertex>\n#include <begin_vertex>',
      fragmentShader: '',
    };
    mat.onBeforeCompile(shader, null);
    assert.ok(shader.vertexShader.includes('invariant gl_Position;'), 'crowd shader declares invariant gl_Position');
  }
  batches.dropCrowdBatches();
  for (const { first, mesh } of made) {
    assert.equal(first.parent, null);
    assert.equal(mesh.parent, null);
  }
});

function checkLargeColourDraw(scene, batch) {
  const camera = new THREE.Camera();
  let submissions = 0;
  const gl = { flush: () => submissions++ },
    renderer = { getContext: () => gl };
  const draw = depthFirst => {
    flushCrowdBatch(batch, depthFirst);
    batch.mesh.onBeforeRender(renderer, scene, camera, batch.mesh.geometry);
  };
  const count = Math.ceil(6_000_000 / batch.mesh.geometry.index.count);
  growCrowdBatch(scene, batch, count);
  batch.count = count;
  draw(true);
  assert.equal(submissions, 0, 'no depth pass in the mirror');
  camera.layers.enable(RENDER_LAYERS.unmirrored);
  draw(false);
  assert.equal(submissions, 0, 'no submission without depth first');
  batch.count--;
  draw(true);
  assert.equal(submissions, 0, 'small draws stay together');
  batch.count++;
  draw(true);
  assert.equal(submissions, 1, 'submit before the large colour draw even after growth');
  assert.equal(batch.first.count, count);
  assert.equal(batch.mesh.count, count);
}

test('the near stand-in for the shader compiler is drawn only while frames are unseen', () => {
  const scene = new THREE.Scene();
  const { buildBody, kit } = createFigureBuilder();
  const { assembleFigure } = createFigureAssembler({
    material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
  });
  let unseen = true;
  const batches = createCrowdBatches({
    scene,
    createFarMaterial: () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    buildFigure: (look, seed, _near, bodies) => {
      const far = bodies?.[0] || buildBody(look, seed, 1);
      return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
    },
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: () => 0,
    warmWhile: () => unseen,
  });
  const crowds = [];
  registerCrowd(crowds, [{ ax: -2, az: 0, bx: 4, bz: 0, sp: 1.2, ph: 0.5, s: 1, role: 'walk' }], {
    tones: [0x884433],
    x: 0,
    z: 0,
    range: 120,
    kind: 'city',
    groundAt: () => 0,
  });
  batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds);
  const stand = scene.children.filter(o => o.name.startsWith('Crowd near, for the shader compiler'));
  assert.equal(stand.length, 2, 'the stand-in and its depth first');
  for (const one of stand) {
    assert.equal(one.visible, false, 'hidden until asked');
    assert.equal(one.count, 1);
  }
  const mesh = stand.find(o => o.name === 'Crowd near, for the shader compiler');
  assert.equal(mesh.castShadow, true, 'its shadow passes are drawn too');
  assert.ok(mesh.geometry.getAttribute('aTag').array instanceof Int16Array, 'its tags are laid out as the welded figures carry them');
  // the far tiers' stand-ins: each far batch's own materials and passes, in the layout of its own geometry
  const far = scene.children.filter(o => o.name.startsWith('Crowd far, for the shader compiler'));
  const real = batches.batches.batches.filter(b => b.mesh.name.startsWith('Crowd distant') || b.mesh.name.startsWith('Crowd remote'));
  assert.ok(far.length >= 2, 'a stand-in for the far tiers, with and without the depth first');
  for (const one of far) {
    assert.equal(one.visible, false, 'hidden until asked');
    assert.equal(one.count, 1);
    assert.equal(one.geometry.getAttribute('position').count, 3);
    assert.equal(one.geometry.getAttribute('aCrowdRows').itemSize, 2, 'its per-instance rows, as the real batch has');
  }
  for (const batch of real) {
    const like = far.find(o => o.material === batch.mesh.material && o.castShadow === batch.mesh.castShadow);
    assert.ok(like, `${batch.mesh.name}'s material and shadow casting are drawn by a stand-in`);
    for (const name of Object.keys(batch.mesh.geometry.attributes)) {
      const real = batch.mesh.geometry.getAttribute(name),
        stood = like.geometry.getAttribute(name);
      assert.equal(stood.array.constructor, real.array?.constructor ?? stood.array.constructor, `${name} has the real array type`);
      assert.equal(stood.normalized, real.normalized);
    }
  }
  const standing = [...stand, ...far];
  batches.refreshWarm();
  assert.ok(
    standing.every(o => o.visible),
    'drawn while frames are unseen',
  );
  unseen = false;
  batches.refreshWarm();
  assert.ok(
    standing.every(o => !o.visible),
    'hidden in a frame seen',
  );
  unseen = true;
  batches.refreshWarm();
  assert.ok(
    standing.every(o => o.visible),
    'drawn again behind the next curtain',
  );
  // a second build over the same materials makes no second set
  batches.buildCrowdBatches([farCrowdFigure('distant'), farCrowdFigure('remote')], crowds);
  assert.equal(scene.children.filter(o => o.name.startsWith('Crowd far, for the shader compiler')).length, far.length);
});
