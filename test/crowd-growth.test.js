import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { farCrowdFigure } from '../geometry/people/crowd-far.js';
import { createCrowdLookBuilder } from '../geometry/people/crowd-look.js';
import { CROWD_BONES, CROWD_DYE } from '../geometry/people/crowd-weld.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { crowdPose } from '../motion/crowds/crowd-pose.js';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { CROWD_POSE_ROWS } from '../rendering/people/crowd-rows.js';
import { CROWD_POSE_WIDTH, CROWD_TINT_FLOATS } from '../geometry/people/crowd-own.js';
import { castCrowdShadow, createCrowdBatch, growCrowdBatch, growCrowdCapacity } from '../rendering/people/crowd-skinning.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';
import { createTextureBandUploader } from '../rendering/gpu/textures.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
});
const buildFig = (look, seed, _near, bodies) => {
  const far = bodies?.[0] || buildBody(look, seed, 1);
  return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
};

test('growCrowdBatch grows capacity in place, preserves active instances, and leaves shared static attributes intact', () => {
  const scene = new THREE.Scene(),
    source = new THREE.BoxGeometry(1, 1, 1),
    mat = new THREE.MeshBasicMaterial(),
    firstMat = new THREE.MeshBasicMaterial({ colorWrite: false }),
    casting = [new THREE.MeshDepthMaterial(), new THREE.MeshDistanceMaterial()],
    batch = createCrowdBatch(scene, source.clone(), { name: 'test crowd', capacity: 4, material: mat, casting, depthFirst: firstMat });
  castCrowdShadow(scene, batch, source.clone(), casting, 4);
  const sharedPos = batch.mesh.geometry.attributes.position,
    sharedIdx = batch.mesh.geometry.index,
    oldMesh = batch.mesh,
    oldRows = batch.rows,
    oldShadow = batch.shadow;
  assert.equal(growCrowdBatch(scene, batch, 4), false, 'no-op when capacity already fits');
  assert.equal(batch.mesh, oldMesh);

  batch.count = 2;
  batch.mesh.instanceMatrix.array[0] = 7;
  batch.rows.array[3] = 9;
  batch.shadowCount = 1;
  batch.shadow.instanceMatrix.array[0] = 5;
  batch.shadowRows.array[1] = 11;

  let disposedOldGeo = false;
  batch.mesh.geometry.addEventListener('dispose', () => {
    disposedOldGeo = true;
  });

  assert.equal(growCrowdBatch(scene, batch, 12), true);
  assert.equal(disposedOldGeo, true, 'old dynamic geometry wrapper disposed');
  assert.notEqual(batch.mesh, oldMesh);
  assert.notEqual(batch.rows, oldRows);
  assert.notEqual(batch.shadow, oldShadow);
  assert.equal(batch.capacity, 12);
  assert.equal(batch.shadowCapacity, 12);
  assert.equal(batch.mesh.geometry.attributes.position, sharedPos, 'static position attribute stays shared');
  assert.equal(batch.mesh.geometry.index, sharedIdx, 'static index stays shared');
  assert.equal(batch.mesh.instanceMatrix.array[0], 7, 'active instance matrix preserved');
  assert.equal(batch.rows.array[3], 9, 'active crowd rows preserved');
  assert.equal(batch.shadow.instanceMatrix.array[0], 5, 'active shadow matrix preserved');
  assert.equal(batch.shadowRows.array[1], 11, 'active shadow rows preserved');
  assert.equal(batch.first.instanceMatrix, batch.mesh.instanceMatrix, 'depth-first shares grown instanceMatrix');
  assert.equal(scene.children.length, 3, 'old meshes removed and replacements added');
  assert.equal(growCrowdCapacity(12, 10), 12);
  assert.equal(growCrowdCapacity(100, 200), 200 + 256);
  assert.equal(growCrowdCapacity(100, 30000), 30000 + 4096);
  source.dispose();
});

test('appendCrowdBatches grows in place across sequential sets, preserves existing members, and supports fold growth and press crowds', () => {
  const scene = new THREE.Scene(),
    crowds = [],
    bandCalls = [];
  const makePeople = (n, offset = 0) =>
    Array.from({ length: n }, (_, i) => ({ ax: offset + i, az: 0, bx: offset + i + 1, bz: 0, sp: 1.1, ph: i / Math.max(1, n), s: 1 }));
  registerCrowd(crowds, makePeople(60, 0), { tones: [0x667788], x: 0, z: 0, range: 120, kind: 'city', groundAt: () => 0 });

  const upload = (texture, y, bandRows) => {
    bandCalls.push({ texture, y, bandRows, height: texture.image.height, width: texture.image.width });
  };
  upload.bandUpload = true;

  const batches = createCrowdBatches({
    scene,
    buildFigure: buildFig,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    pickLook: c => (c.kind === 'trooper' ? 9 : 0),
    uploadTexture: upload,
    bandBytes: CROWD_POSE_WIDTH * 4 * 4 * 64,
  });

  const fars = () => [farCrowdFigure('distant'), farCrowdFigure('remote'), farCrowdFigure('press')];
  const firstBuilt = batches.buildCrowdBatches(fars().slice(0, 2), crowds);
  const existingMember = crowds[0].list[17];
  existingMember.lod = 2;
  existingMember.dir = 1.23;
  const firstPoseDataSnapshot = batches.poseTexture.image.data.slice(0, 60 * CROWD_POSE_WIDTH * 4);

  // Append 1: exceeds initial exact capacity (60) -> grows pose texture and far batches with reserved headroom.
  registerCrowd(crowds, makePeople(120, 100), { tones: [0x884433], x: 0, z: 0, range: 120, kind: 'trooper', groundAt: () => 0, press: 2 });
  assert.equal(batches.canAppend(crowds), true);
  const appendPlan1 = atOnce(batches.crowdRowsAppend(crowds.slice(1)));
  assert.equal(appendPlan1.startRow, 60);
  assert.equal(appendPlan1.addedPeople, 120);
  const bands1 = [...batches.sendPoseAppend(appendPlan1)];
  assert.ok(bands1.length >= 1, 'grown pose texture uploaded in bands');
  const after1 = batches.appendCrowdBatches(fars(), crowds, appendPlan1);
  assert.equal(after1, firstBuilt, 'activeBatches mutated in place');
  assert.equal(after1.groupCount, 2);
  assert.equal(after1.people, 180);
  assert.equal(after1.hasPress, true, 'press batches lazily created when first press crowd appends');
  assert.equal(existingMember.row, 17, 'existing member row unchanged');
  assert.equal(existingMember.lod, 2, 'existing member lod preserved');
  assert.equal(existingMember.dir, 1.23, 'existing member heading preserved');
  assert.equal(crowds[1].list[0].row, 60, 'appended member starts right after existing people');
  assert.deepEqual(
    batches.poseTexture.image.data.subarray(0, 60 * CROWD_POSE_WIDTH * 4),
    firstPoseDataSnapshot,
    'existing pose rows copied verbatim',
  );

  // Append 2: fits completely inside reserved capacity -> zero texture reallocation, zero InstancedMesh rebuild!
  const poseBefore2 = batches.poseTexture,
    distantMeshBefore2 = after1.distant.mesh,
    pressMeshBefore2 = after1.press.mesh;
  bandCalls.length = 0;
  registerCrowd(crowds, makePeople(40, 300), { tones: [0x336699], x: 0, z: 0, range: 120, kind: 'city', groundAt: () => 0 });
  const appendPlan2 = atOnce(batches.crowdRowsAppend(crowds.slice(2)));
  const bands2 = [...batches.sendPoseAppend(appendPlan2)];
  assert.ok(bands2.length >= 1);
  assert.ok(
    bandCalls.every(c => c.texture === poseBefore2 && c.y >= 180 && c.y + c.bandRows <= 220),
    'in-place append uploads only newly appended pose rows',
  );
  batches.appendCrowdBatches(fars(), crowds, appendPlan2);
  assert.equal(batches.poseTexture, poseBefore2, 'poseTexture reused in place');
  assert.equal(after1.distant.mesh, distantMeshBefore2, 'distant InstancedMesh reused in place');
  assert.equal(after1.press.mesh, pressMeshBefore2, 'press InstancedMesh reused in place');
  assert.equal(crowds[2].list[0].row, 180);

  // Parity check: tints for all 220 people match a fresh full planCrowdRows byte-for-byte.
  const full = atOnce(batches.crowdRows(crowds));
  assert.equal(full.people, 220);
  for (let r = 0; r < 220; r++) {
    const off = (r * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4;
    for (let j = 0; j < 12; j++) {
      assert.equal(batches.poseTexture.image.data[off + j], full.data[off + j], `tint mismatch at row ${r} float ${j}`);
    }
  }

  // Append 3: push past CROWD_POSE_ROWS so fold grows from 1 -> 2 while keeping flat row offsets identical.
  registerCrowd(crowds, makePeople(CROWD_POSE_ROWS, 500), { tones: [0x557744], x: 0, z: 0, range: 120, kind: 'city', groundAt: () => 0 });
  const appendPlan3 = atOnce(batches.crowdRowsAppend(crowds.slice(3))),
    before3 = batches.poseTexture.image.data.slice(0, 220 * CROWD_POSE_WIDTH * 4),
    bands3 = [...batches.sendPoseAppend(appendPlan3)];
  assert.ok(bands3.filter(b => typeof b === 'number').length > 4, 'the 220 rows copied a band of 64 at a time, then sent');
  assert.deepEqual(appendPlan3.texture.image.data.subarray(0, 220 * CROWD_POSE_WIDTH * 4), before3, 'rows copied verbatim across bands');
  batches.appendCrowdBatches(fars(), crowds, appendPlan3);
  assert.equal(after1.poseFold, 2, 'pose fold doubled cleanly past CROWD_POSE_ROWS');
  assert.equal(crowds[3].list[0].row, 220);
  assert.deepEqual(
    batches.poseTexture.image.data.subarray(0, 60 * CROWD_POSE_WIDTH * 4),
    firstPoseDataSnapshot,
    'original rows still intact after fold increase',
  );
  batches.dropCrowdBatches();
});

test('createTextureBandUploader allocates via initTexture once then uploads contiguous row bands via single texSubImage2D calls', () => {
  const calls = [],
    props = new WeakMap();
  const mockRenderer = {
    properties: {
      get(tex) {
        if (!props.has(tex)) props.set(tex, {});
        return props.get(tex);
      },
    },
    initTexture(tex) {
      calls.push({ kind: 'initTexture', ranges: tex.updateRanges.length, height: tex.image.height });
      tex.clearUpdateRanges();
      props.get(tex).__webglTexture = { id: 1 };
    },
    getContext() {
      return {
        TEXTURE_2D: 0x0de1,
        RGBA: 0x1908,
        FLOAT: 0x1406,
        UNPACK_ROW_LENGTH: 1,
        UNPACK_SKIP_PIXELS: 2,
        UNPACK_SKIP_ROWS: 3,
        UNPACK_FLIP_Y_WEBGL: 4,
        UNPACK_PREMULTIPLY_ALPHA_WEBGL: 5,
        UNPACK_ALIGNMENT: 6,
      };
    },
    state: {
      bindTexture() {},
      pixelStorei() {},
      texSubImage2D(_t, _l, _x, y, w, h, _fmt, _type, arr) {
        calls.push({ kind: 'texSubImage2D', y, w, h, len: arr.length });
      },
    },
  };
  const upload = createTextureBandUploader(mockRenderer);
  assert.equal(upload.bandUpload, true);
  const data = new Float32Array(64 * 100 * 4),
    tex = new THREE.DataTexture(data, 64, 100, THREE.RGBAFormat, THREE.FloatType);
  upload(tex, 0, 50);
  upload(tex, 50, 50);
  assert.deepEqual(calls, [
    { kind: 'initTexture', ranges: 1, height: 100 },
    { kind: 'texSubImage2D', y: 1, w: 64, h: 49, len: 64 * 49 * 4 },
    { kind: 'texSubImage2D', y: 50, w: 64, h: 50, len: 64 * 50 * 4 },
  ]);
});

const street = { x: 0, z: 0, range: 50, kind: 'city', tones: [0x252b31, 0x385f91, 0xdac9ae, 0xd5c4a7] };
const person = (ax, role = 'walk') => ({ ax, az: -0.1, bx: ax + 2, bz: -0.1, role, s: 1, sp: role === 'walk' ? 1 : 0 });

test('nearby walkers and talkers keep their own clothes through a sliced plan, an append and a rebuild', () => {
  const crowds = [],
    batches = createCrowdBatches({
      scene: new THREE.Scene(),
      buildFigure: buildFig,
      buildCrowdLook: createCrowdLookBuilder({ buildBody }),
      crowdPose,
      pickLook: () => 0,
    }),
    fars = () => [farCrowdFigure('distant'), farCrowdFigure('remote')];
  // One-person crowds with the same seed start with exactly the same look and dye.
  const add = (x, extra = {}, role) => registerCrowd(crowds, [person(x, role)], { ...street, ...extra }).list[0];
  const first = add(-0.2),
    second = add(14.7, {}, 'talk'),
    far = add(-15.3),
    upstairs = add(0, { space: 'upstairs' });
  const before = first.c1.getHex();
  const plan = atOnce(batches.crowdRows(crowds, 1));
  assert.deepEqual(plan, atOnce(batches.crowdRows(crowds)));
  assert.equal(second.c1.getHex(), before, 'an uncommitted plan changes nobody');
  batches.buildCrowdBatches(fars(), crowds, plan);
  assert.notEqual(second.c1.getHex(), before);
  assert.equal(far.c1.getHex(), before);
  assert.equal(upstairs.c1.getHex(), before);
  first.ax = 60;
  const newcomer = add(61),
    appended = atOnce(batches.crowdRowsAppend(crowds.slice(4)));
  batches.appendCrowdBatches(fars(), crowds, appended);
  assert.notEqual(newcomer.c1.getHex(), before, 'the next arrival sees the walker at the new position');
  assert.equal(first.c1.getHex(), before);
  second.ax = 110;
  const rebuilt = atOnce(batches.crowdRows(crowds));
  const tint = (data, i) => data.slice((i + 1) * CROWD_POSE_WIDTH * 4 - CROWD_TINT_FLOATS, (i + 1) * CROWD_POSE_WIDTH * 4);
  assert.deepEqual(tint(rebuilt.data, 1), tint(plan.data, 1));
  assert.deepEqual(tint(rebuilt.data, 4), appended.tints);
});

test('nearby shades of the same jacket count as a match even under a bag', () => {
  const shirt = { cut: 'jacket', colour: CROWD_DYE };
  const batches = createCrowdBatches({
    scene: new THREE.Scene(),
    buildFigure: buildFig,
    buildCrowdLook: createCrowdLookBuilder({ buildBody }),
    crowdPose,
    looks: [
      ['plain', { wears: [shirt] }],
      ['pack', { wears: [shirt, { cut: 'backpack' }] }],
      ['uniform', { wears: [{ cut: 'jacket', colour: 0xdac9ae }] }],
    ],
    pickLook: (_, m) => m.look,
  });
  const crowds = [];
  const add = (tones, look, out = 1) => registerCrowd(crowds, [{ ...person(0), out, look }], { ...street, tones });
  add([0x385f91], 0, 0);
  add([0xdac9ae], 0);
  add([0x385f91, 0xdac9ae, 0xd5c4a7], 1);
  add([0x385f91, 0xdac9ae, 0xd5c4a7], 2);
  add([0xdac9ae], 1);
  const initial = crowds[2].list[0].c1;
  assert.ok(initial.r > initial.b);
  const { data } = atOnce(batches.crowdRows(crowds));
  const colour = i => new THREE.Color().fromArray(data, (i + 1) * CROWD_POSE_WIDTH * 4 - CROWD_TINT_FLOATS);
  assert.ok(colour(2).b > colour(2).r);
  assert.deepEqual(colour(4), colour(1), 'one dye admits no change');
  assert.deepEqual(colour(3), new THREE.Color().fromArray(Float32Array.from(crowds[3].list[0].c1.toArray())));
});
