import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { lizardBody } from '../geometry/animals/lizard-body.js';
import { wallLizardPerches } from '../geometry/animals/wall-lizard-perches.js';
import { createWallLizards } from '../rendering/animals/wall-lizards.js';

const ground = (x, z) => 2 + x * 0.1 + z * 0.05;
const world = (u, v) => [20 + v, 10 + u];

function wall() {
  const perches = wallLizardPerches({
    patches: [
      { u: 4, v: 8, side: 1, count: 2, spread: 1, moving: true },
      { u: 30, v: 20, side: -1, count: 1, spread: 0 },
      { u: 12, v: 8, side: 1, count: 1, spread: 0 }, // a gap between two runs
    ],
    world,
    ground,
    seed: 51,
  });
  perches.curtain(0, 8, 10, 8, 3);
  perches.curtain(30, 10, 30, 30, 2);
  return perches.finish();
}

test('perches use the actual face of an intact curtain and an independent repeatable seed', () => {
  const rows = wall();
  assert.deepEqual(rows, wall());
  const group = createWallLizards(
    { bodies: { near: lizardBody({ far: true }) }, perches: rows, range: 8 },
    () => new THREE.MeshBasicMaterial(),
  );
  const { update } = group,
    [mesh] = group.mesh.children;
  assert.equal(mesh.instanceMatrix.count, 3);
  assert.equal(group.mesh.visible, false);
  const eye = new THREE.Vector3(30, 7, 14);
  const m = new THREE.Matrix4();
  // where one stands in the world: the mesh stands by the eye and holds each from there
  const placed = i => {
    mesh.getMatrixAt(i, m);
    m.premultiply(mesh.matrixWorld);
  };
  for (const seconds of [0, 0.3, 3, 9, 14, 25, 50]) {
    update(eye, true, seconds);
    assert.equal(mesh.count, 2);
    for (let i = 0; i < mesh.count; i++) {
      placed(i);
      assert.ok(m.determinant() > 0);
      assert.ok(Math.abs(m.elements[12] - 29.5) < 0.002);
      assert.ok(m.elements[4] > 0 && Math.abs(m.elements[5]) < 1e-6);
    }
  }
  update(eye, false, 0);
  assert.equal(group.mesh.visible, false);
  update(eye.set(30, 40, 14), true, 0);
  assert.equal(group.mesh.visible, false);
  update(eye.set(40, 10, 41), true, 0);
  assert.equal(mesh.count, 1);
  placed(0);
  assert.ok(Math.abs(m.elements[14] - 41) < 0.002);
  assert.ok(m.elements[6] > 0);
});
