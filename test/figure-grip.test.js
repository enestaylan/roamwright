import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { handOf } from '../motion/people/figure-fingers.js';
import { easeGrip, gripOn, gripPlace, gripPoint, gripShape, newGrip } from '../motion/people/figure-grip.js';

// Each bone's turn, in order, as plain numbers to compare (two turns eased apart differ in their last digits).
const turnsOf = bones => bones.map(bone => bone.quaternion.toArray());
const sameTurns = (a, b) => a.every((turn, i) => turn.every((value, j) => Math.abs(value - b[i][j]) < 1e-6));
const hand = handOf();
// A right hand's bones, as a skeleton hangs them from the hand's bone.
const skeletonHand = (radius, s = 1) => {
  const bones = Array.from({ length: hand.count }, () => new THREE.Object3D());
  return { bones, grip: newGrip(bones, 0, { side: s, girth: 1, radius }) };
};

test('a hand closes round what it is given at once or eased, opens again when let go, and rests once it is there', () => {
  const { bones, grip } = skeletonHand(0.021);
  assert.equal(grip.r, 0.021);
  assert.equal(grip.eased, 1, 'a hand not yet seen closes at once');
  const shut = turnsOf(bones);
  gripOn(grip, 0);
  assert.equal(grip.eased, 0, 'letting go begins');
  assert.deepEqual(turnsOf(bones), shut, 'and moves nothing until a frame eases it');
  easeGrip(grip, 0.15);
  assert.ok(grip.eased > 0.4 && grip.eased < 0.7, 'opening takes longer than closing');
  const halfway = turnsOf(bones);
  assert.notDeepEqual(halfway, shut, 'halfway there the fingers have moved');
  easeGrip(grip, 0.15);
  assert.equal(grip.eased, 1);
  const open = turnsOf(bones);
  assert.notDeepEqual(open, halfway);
  easeGrip(grip, 1);
  assert.deepEqual(turnsOf(bones), open, 'a hand at rest is left alone');
  gripOn(grip, 0.021);
  assert.equal(grip.eased, 0);
  easeGrip(grip, 0.2);
  assert.ok(sameTurns(turnsOf(bones), shut), 'closed again on the same thing, it lies as it did');
  const closed = turnsOf(bones);
  gripOn(grip, 0.021);
  easeGrip(grip, 0.2);
  assert.deepEqual(turnsOf(bones), closed, 'asked for what it already holds, it does not move');
});

test('an empty hand points with one finger, lies flat or spread, and goes back to lying open', () => {
  const { bones, grip } = skeletonHand(0);
  assert.equal(grip.shape, 'open');
  const open = turnsOf(bones);
  gripPoint(grip, true);
  assert.deepEqual([grip.shape, grip.points, grip.eased], ['point', true, 0]);
  easeGrip(grip, 0.2);
  const point = turnsOf(bones);
  assert.notDeepEqual(point, open);
  gripShape(grip, 'point');
  assert.equal(grip.eased, 1, 'a hand already in a shape is left alone');
  for (const [shape, before] of [
    ['flat', point],
    ['spread', null],
  ]) {
    gripShape(grip, shape);
    assert.equal(grip.eased, 0);
    easeGrip(grip, 0.2);
    const now = turnsOf(bones);
    assert.notDeepEqual(now, before, `${shape} lies otherwise than the shape before it`);
    assert.equal(grip.points, false, `${shape} is not a pointing hand`);
  }
  gripPoint(grip, false);
  assert.deepEqual([grip.shape, grip.points], ['open', false]);
  easeGrip(grip, 0.3);
  assert.ok(sameTurns(turnsOf(bones), open), 'and it lies open as it did');
});

test('a hand given something drops its gesture and closes on it', () => {
  const { bones, grip } = skeletonHand(0);
  gripPoint(grip, true);
  easeGrip(grip, 0.2);
  gripOn(grip, 0.03);
  assert.deepEqual([grip.shape, grip.points, grip.r], ['open', false, 0.03]);
  easeGrip(grip, 0.2);
  assert.ok(sameTurns(turnsOf(bones), turnsOf(skeletonHand(0.03).bones)), 'as a hand closed on it from rest');
});

test('what a hand holds sits before its palm, further away the wider it is, and is carried by the wrist', () => {
  const { grip } = skeletonHand(0.021);
  const wrist = new THREE.Object3D();
  const thin = gripPlace(grip, wrist, 0.021, new THREE.Vector3()),
    wide = gripPlace(grip, wrist, 0.06, new THREE.Vector3());
  assert.ok(thin.toArray().every(Number.isFinite));
  assert.ok(Math.hypot(wide.x, wide.z) > Math.hypot(thin.x, thin.z), 'something wider is held further from the hand');
  wrist.rotation.y = Math.PI / 2;
  wrist.updateMatrixWorld();
  const turned = gripPlace(grip, wrist, 0.021, new THREE.Vector3());
  assert.ok(Math.abs(turned.length() - thin.length()) < 1e-9, 'as far from the wrist as before it turned');
  assert.ok(Math.abs(turned.x - thin.z) < 1e-6 && Math.abs(turned.z + thin.x) < 1e-6, 'and turned with it');
  const left = skeletonHand(0.021, -1).grip;
  const mirrored = gripPlace(left, new THREE.Object3D(), 0.021, new THREE.Vector3());
  assert.ok(Math.abs(mirrored.x + thin.x) < 1e-9, 'a left hand holds it on its other side');
});
