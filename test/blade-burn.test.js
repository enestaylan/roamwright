import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createBladeBurn } from '../rendering/blade-burn.js';

// An actor whose fist holds a blade pointing straight up, 2 m over the ground at x 5.
function swordsman() {
  const group = new THREE.Group(),
    itemR = new THREE.Object3D();
  group.position.set(5, 0, 0);
  itemR.position.set(0, 2, 0);
  itemR.rotation.x = -Math.PI / 2; // its +z turned up
  group.add(itemR);
  group.updateMatrixWorld(true);
  return { group, itemR, active: true };
}

test('a burning blade throws its kind along the blade, at its rate, until it goes out', () => {
  const thrown = [];
  const burn = createBladeBurn({ burst: (kind, x, y, z, n) => thrown.push({ kind, x, y, z, n }), lengthOf: () => 1, random: () => 0.5 });
  const a = swordsman();
  assert.equal(burn.start(a, 'darkFire', 1, { rate: 30 }), true);
  for (let i = 0; i < 30; i++) burn.update(1 / 60);
  assert.equal(thrown.length, 15);
  for (const p of thrown) {
    assert.equal(p.kind, 'darkFire');
    assert.ok(Math.abs(p.x - 5) < 1e-9 && Math.abs(p.z) < 1e-9);
    assert.ok(Math.abs(p.y - (2 + 0.22 + 0.78 * 0.5)) < 1e-9, 'half way along the burning length, over the fist');
  }
  for (let i = 0; i < 60; i++) burn.update(1 / 60);
  const done = thrown.length;
  assert.ok(done >= 29 && done <= 31);
  burn.update(0.5);
  assert.equal(thrown.length, done, 'out after its seconds');
});

test('a blade follows the fist, a hidden one throws nothing, and clear puts every one out', () => {
  const thrown = [];
  const burn = createBladeBurn({ burst: (kind, x) => thrown.push(x), lengthOf: () => 1 });
  const a = swordsman();
  burn.start(a, 'fire', 10, { rate: 60 });
  burn.update(0.1);
  a.group.position.x = 9;
  a.group.updateMatrixWorld(true);
  thrown.length = 0;
  burn.update(0.1);
  assert.ok(thrown.length > 0 && thrown.every(x => Math.abs(x - 9) < 1e-9));
  a.group.visible = false;
  thrown.length = 0;
  burn.update(0.1);
  assert.equal(thrown.length, 0);
  a.group.visible = true;
  burn.clear();
  burn.update(0.1);
  assert.equal(thrown.length, 0);
  assert.equal(burn.start({ group: new THREE.Group() }, 'fire', 1), false, 'nothing in the hand');
});
