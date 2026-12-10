import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { wallLizardParts } from '../geometry/wall-lizard.js';
import { wallLizardPerches } from '../geometry/wall-lizard-perches.js';
import { createWallLizards } from '../rendering/wall-lizards.js';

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
  const group = createWallLizards({ parts: wallLizardParts(), perches: rows, range: 8 }, new THREE.MeshBasicMaterial());
  const { mesh, update } = group;
  assert.equal(mesh.instanceMatrix.count, 3);
  assert.equal(mesh.visible, false);
  const eye = new THREE.Vector3(30, 7, 14);
  const m = new THREE.Matrix4();
  for (const seconds of [0, 0.3, 3, 9, 14, 25, 50]) {
    update(eye, true, seconds);
    assert.equal(mesh.count, 2);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      assert.ok(m.determinant() > 0);
      assert.ok(Math.abs(m.elements[12] - 29.5) < 0.002);
      assert.ok(m.elements[4] > 0 && Math.abs(m.elements[5]) < 1e-6);
    }
  }
  update(eye, false, 0);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.count, 0);
  update(eye.set(30, 40, 14), true, 0);
  assert.equal(mesh.count, 0);
  update(eye.set(40, 10, 41), true, 0);
  assert.equal(mesh.count, 1);
  mesh.getMatrixAt(0, m);
  assert.ok(Math.abs(m.elements[14] - 41) < 0.002);
  assert.ok(m.elements[6] > 0);
});

test('the indexed skin lies on its pads with a flattened back, a narrow tail and four splayed feet', () => {
  const { position, normal, color, index } = wallLizardParts();
  assert.ok(index.length / 3 < 600);
  assert.ok(index.length > position.length / 3);
  assert.equal(position.length, normal.length);
  assert.ok(color.length >= position.length);
  const feet = new Set();
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.subarray(i, i + 3);
    assert.ok(y >= -0.001 && y < 0.16);
    if (Math.abs(x) > 0.1 && y < 0.009) feet.add(Math.sign(x) + ',' + Math.sign(z));
  }
  assert.equal(feet.size, 4);
});
