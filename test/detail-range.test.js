import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PerspectiveCamera } from 'three';
import { createPaddedFrustum } from 'roamwright/rendering/batches/cell-lod-frustum.js';
import { castCrowdShadow, createCrowdBatch, flushCrowdBatch } from 'roamwright/rendering/people/crowd-skinning.js';
import { detailLens, withinDetailRange, detailLevel, updateNearGroups } from 'roamwright/runtime/frames/detail-range.js';

test('perspective detail follows vertical FOV and optical zoom', () => {
  const camera = new PerspectiveCamera();
  for (const base of [50, 66, 76, 90]) {
    camera.fov = base;
    camera.zoom = 1;
    assert.equal(detailLens(camera, base), 1);
    assert.equal(withinDetailRange(30 ** 2, false, detailLens(camera, base), [19, 21]), false);
    camera.zoom = 2;
    assert.equal(detailLens(camera, base), 2);
    camera.zoom = 1;
    camera.fov = (2 * Math.atan(Math.tan((base * Math.PI) / 360) / 2) * 180) / Math.PI;
    assert.ok(Math.abs(detailLens(camera, base) - 2) < 1e-12);
    assert.ok(withinDetailRange(30 ** 2, false, detailLens(camera, base), [19, 21]));
  }
});

test('first sight uses the midpoint and reversals retain the same mesh through the band', () => {
  const pick = (d, last) => withinDetailRange(d * d, last, 1, [9, 11]);
  assert.equal(pick(10), false);
  assert.equal(pick(9.99), true);
  let last;
  const results = [12, 10, 9, 8.99, 10, 10.99, 10, 11, 10].map(d => (last = pick(d, last)));
  assert.deepEqual(results, [false, false, false, true, true, true, true, false, false]);
});

test('detailLevel caps telephoto promotion on near and medium tiers while preserving light range', () => {
  const near = [15, 16],
    medium = [25, 27],
    light = [39, 41];
  const ranges = { near, medium, light },
    capped = { ...ranges, nearLensCap: 1.5, mediumLensCap: 1.85 };
  assert.equal(detailLevel(45 ** 2, 0, 3.5, ranges), 3);
  assert.equal(detailLevel(45 ** 2, 0, 3.5, capped), 2);
  assert.equal(detailLevel(80 ** 2, 0, 3.5, capped), 1);
  assert.equal(detailLevel(160 ** 2, 0, 3.5, capped), 0);
});

test('castCrowdShadow supports independent shadow-pass culling and partial buffer uploads', () => {
  const scene = new THREE.Scene(),
    colourGeo = new THREE.BoxGeometry(1, 1, 1),
    shadowGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5),
    mat = new THREE.MeshBasicMaterial(),
    depth = new THREE.MeshDepthMaterial(),
    dist = new THREE.MeshDistanceMaterial();
  const batch = createCrowdBatch(scene, colourGeo, { name: 'Soldiers', capacity: 8, material: mat, casting: [depth, dist] });
  castCrowdShadow(scene, batch, shadowGeo, [depth, dist], 8);
  assert.equal(batch.mesh.castShadow, false);
  assert.equal(batch.shadow.castShadow, true);
  assert.notEqual(batch.shadow.instanceMatrix, batch.mesh.instanceMatrix);
  assert.ok(batch.shadowRows);

  batch.count = 5;
  batch.shadowCount = 2;
  flushCrowdBatch(batch);
  assert.equal(batch.mesh.count, 5);
  assert.equal(batch.shadow.count, 2);
  assert.equal(batch.shadow.visible, true);
  batch.shadow.onBeforeRender();
  assert.equal(batch.shadow.count, 0);
  batch.shadow.onAfterRender();
  assert.equal(batch.shadow.count, 2);

  batch.shadowCount = 0;
  flushCrowdBatch(batch);
  assert.equal(batch.shadow.visible, false);
});

test('updateNearGroups toggles near and far visibility with 2D/3D range, from bound, and single lazy raise', () => {
  let raised = 0;
  const nearA = { visible: false },
    farA = { visible: true },
    nearB = { visible: false },
    farB = { visible: true },
    lazyMesh = { visible: false };
  const groups = [
    { group: nearA, far: farA, x: 10, z: 0, range: 30 },
    { group: nearB, far: farB, x: 0, y: 20, z: 0, range: 40, from: 10 },
    {
      group: null,
      x: -20,
      z: 0,
      range: 15,
      raise() {
        raised++;
        return lazyMesh;
      },
    },
  ];
  updateNearGroups(groups, { x: 100, y: 0, z: 0 });
  assert.deepEqual(
    [nearA.visible, farA.visible, nearB.visible, farB.visible, lazyMesh.visible, raised],
    [false, true, false, true, false, 0],
  );
  updateNearGroups(groups, { x: 0, y: 22, z: 0 });
  assert.deepEqual(
    [nearA.visible, farA.visible, nearB.visible, farB.visible, lazyMesh.visible, raised],
    [true, false, false, true, false, 0],
  );
  updateNearGroups(groups, { x: -18, y: 2, z: 0 });
  assert.deepEqual(
    [nearA.visible, farA.visible, nearB.visible, farB.visible, lazyMesh.visible, raised],
    [true, false, true, false, true, 1],
  );
  updateNearGroups(groups, { x: -19, y: 2, z: 0 });
  assert.equal(raised, 1, 'raise runs once');

  // Optional frustum culling against entry.box hides both near and far meshes when out of view.
  const cam = new PerspectiveCamera(40, 16 / 9, 0.5, 500);
  cam.position.set(0, 5, 0);
  cam.lookAt(0, 5, -50);
  cam.updateMatrixWorld();
  const frustum = createPaddedFrustum(8)(cam);
  const nearIn = { visible: false },
    farIn = { visible: false },
    nearOut = { visible: true },
    farOut = { visible: true };
  const boxed = [
    {
      group: nearIn,
      far: farIn,
      x: 0,
      y: 2,
      z: -20,
      range: 50,
      box: new THREE.Box3(new THREE.Vector3(-4, 0, -24), new THREE.Vector3(4, 3, -16)),
    },
    {
      group: nearOut,
      far: farOut,
      x: 0,
      y: 2,
      z: 20,
      range: 50,
      box: new THREE.Box3(new THREE.Vector3(-4, 0, 16), new THREE.Vector3(4, 3, 24)),
    },
  ];
  updateNearGroups(boxed, cam.position, frustum);
  assert.deepEqual([nearIn.visible, farIn.visible, nearOut.visible, farOut.visible], [true, false, false, false]);
});
