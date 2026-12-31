import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { boundPointCasters } from '../rendering/people/crowd-point-shadow.js';
import { geometryOf, geometryView } from '../geometry/meshes/geometry-view.js';
import { CROWD_BONES } from '../geometry/people/crowd-weld.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { castCrowdShadow, createCrowdBatch, growCrowdBatch } from '../rendering/people/crowd-skinning.js';

test('point light faces test the posed shadow members, including a new upload after growth', () => {
  const scene = new THREE.Scene();
  const distance = new THREE.MeshDistanceMaterial();
  const casting = [new THREE.MeshDepthMaterial(), distance];
  const geometry = new THREE.BoxGeometry();
  const batch = createCrowdBatch(scene, geometry, { name: 'walkers', capacity: 2, material: new THREE.MeshBasicMaterial(), casting });
  castCrowdShadow(scene, batch, geometry.clone(), casting, 2);
  const data = new Float32Array(2 * CROWD_POSE_WIDTH * 4);
  const second = CROWD_POSE_WIDTH * 4;
  for (let i = 0; i < CROWD_BONES; i++) {
    const k = second + i * 12;
    data[k] = data[k + 5] = data[k + 10] = 1;
  }
  boundPointCasters(batch.shadow, { value: { image: { data } } });
  const view = new THREE.PerspectiveCamera(90, 1, 0.1, 50);
  const face = (material, expected) => {
    const mesh = batch.shadow;
    mesh.onBeforeShadow(null, mesh, null, view, mesh.geometry, material);
    assert.equal(mesh.count, expected);
    mesh.onAfterShadow();
    assert.equal(mesh.count, 1);
  };
  batch.shadow.count = batch.shadowCount = 1;
  batch.shadowRows.setX(0, 1);
  batch.shadow.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, 12));
  face(distance, 0);
  face(casting[0], 1);
  view.rotation.y = Math.PI;
  view.updateMatrixWorld();
  face(distance, 1);
  view.rotation.y = 0;
  view.updateMatrixWorld();
  // A joint reaches into the face even though the instance origin is still behind the light.
  data[second + (CROWD_BONES - 1) * 12 + 11] = -14;
  batch.shadow.instanceMatrix.needsUpdate = true;
  face(distance, 1);
  growCrowdBatch(scene, batch, 4);
  batch.shadow.onBeforeRender();
  assert.equal(batch.shadow.count, 0);
  batch.shadow.onAfterRender();
  assert.equal(batch.shadow.count, 1);
  batch.shadowRows.setX(0, 0);
  batch.shadow.instanceMatrix.needsUpdate = true;
  face(distance, 0);
  batch.shadow.position.z = -24;
  batch.shadow.updateMatrixWorld();
  face(distance, 1);
});

test('a crowd made of a body that is on the card already is bounded as the first one was', () => {
  const scene = new THREE.Scene(),
    casting = [new THREE.MeshDepthMaterial(), new THREE.MeshDistanceMaterial()],
    body = geometryOf({ position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]) }),
    unknown = geometryOf({ position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]) }),
    poses = { value: { image: { data: new Float32Array(CROWD_POSE_WIDTH * 4) } } },
    crowdOf = geometry => {
      const batch = createCrowdBatch(scene, geometryView(geometry), { name: 'walkers', capacity: 1, material: casting[0], casting });
      castCrowdShadow(scene, batch, geometryView(geometry), casting, 1);
      boundPointCasters(batch.shadow, poses);
      return Object.hasOwn(batch.shadow, 'onBeforeShadow');
    };
  assert.equal(crowdOf(body), true);
  for (const { attributes } of [body, unknown]) attributes.position.onUploadCallback(); // drawn: the page lets go of its points
  assert.equal(body.attributes.position.array, null);
  assert.equal(crowdOf(body), true);
  assert.equal(crowdOf(unknown), false); // never seen with its points: never left out of a shadow
});
