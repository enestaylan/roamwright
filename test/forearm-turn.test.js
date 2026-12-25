import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { turnForearm } from '../motion/crowds/crowd-bones.js';
import { FOREARM, FORE_R, HAND_R, SHOULDERS, UPPER_ARM } from '../geometry/bodies/figure-bones.js';
import { LOOK, people } from './figure-stage.js';

// How far the thinnest place of the wrist is from its middle, by which way round, with the hand turned over by so much.
function wristAt(turn) {
  const a = people()(LOOK),
    mesh = a.group.children.find(part => part.isSkinnedMesh && part.visible),
    { position, skinIndex } = mesh.geometry.attributes,
    joint = SHOULDERS - UPPER_ARM - FOREARM,
    at = new Vector3(),
    middle = new Vector3();
  a.handR.rotation.set(0, turn, 0);
  a.group.updateMatrixWorld(true);
  mesh.skeleton.update();
  a.handR.getWorldPosition(middle);
  let broad = 0;
  for (let i = 0; i < position.count; i++) {
    if (![skinIndex.getX(i), skinIndex.getY(i)].includes(HAND_R) || Math.abs(position.getY(i) - joint) > 0.004) continue;
    at.fromBufferAttribute(position, i);
    mesh.applyBoneTransform(i, at).applyMatrix4(mesh.matrixWorld);
    broad = Math.max(broad, Math.hypot(at.x - middle.x, at.z - middle.z));
  }
  return { broad, a, mesh };
}

test('a wrist is not wrung when the hand is turned over, and no bone moves for it', () => {
  const straight = wristAt(0),
    over = wristAt(1.45);
  assert.ok(straight.broad > 0.02);
  assert.ok(over.broad > straight.broad * 0.88, `${over.broad} m of ${straight.broad} are left`);
  assert.deepEqual(over.a.foreR.quaternion.toArray(), straight.a.foreR.quaternion.toArray());
  assert.equal(over.mesh.skeleton.bones[FORE_R], over.a.foreR);
  // the same however often it is brought up to date
  const before = over.mesh.skeleton.boneMatrices.slice();
  over.mesh.skeleton.update();
  assert.deepEqual(over.mesh.skeleton.boneMatrices, before);
});

test('in a crowd too the skin of the forearm goes some of the way the hand is turned, and stays where it was', () => {
  for (const turn of [-1.45, -0.6, 0.6, 1.45]) {
    // a crowd's bone: three axes and a place, twelve numbers, here after another's
    const lying = new Matrix4().makeRotationX(1.1).setPosition(0.3, 1.1, 0.2),
      bones = [lying, lying].flatMap(m => [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map(i => m.elements[i])),
      before = bones.slice(),
      axis = (from, at) => new Vector3(...from.slice(12 + at * 3, 15 + at * 3));
    turnForearm(bones, 12, turn);
    assert.deepEqual(bones.slice(0, 12), before.slice(0, 12), 'another bone');
    assert.deepEqual(axis(bones, 1), axis(before, 1), 'it lies as it did');
    assert.deepEqual(axis(bones, 3), axis(before, 3), 'and where it did');
    const hand = new Vector3().setFromMatrixColumn(lying.clone().multiply(new Matrix4().makeRotationY(turn)), 0),
      [left, whole] = [axis(bones, 0), axis(before, 0)].map(across => across.angleTo(hand));
    assert.ok(left < whole * 0.65 && left > 0, `${left} of ${whole} rad are left for the wrist`);
  }
});
