import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, Vector3 } from 'three';
import { cupShare, cupStands, cupTaken, levelCups } from '../motion/people/cup-in-hand.js';

// An arm's last two bones, the forearm turned any way.
function someone(turn) {
  const forearm = new Object3D(),
    wrist = new Object3D();
  forearm.rotation.set(...turn);
  wrist.position.y = -0.25;
  forearm.add(wrist);
  return { foreL: forearm, handL: wrist, foreR: forearm, handR: wrist };
}
const thumbSide = wrist => {
  wrist.updateWorldMatrix(true, false);
  return new Vector3().setFromMatrixColumn(wrist.matrixWorld, 2);
};

test('a hand with a cup stands with its thumb up, however the forearm lies on the table', () => {
  for (let k = 0; k < 80; k++) {
    // a forearm within forty degrees of level, pointing and rolled any way
    const turn = [-Math.PI / 2 + Math.sin(k * 3.1) * 0.6, 0, 0],
      a = someone(turn),
      aim = new Object3D(),
      roll = new Object3D();
    roll.rotation.y = k * 1.7;
    aim.rotation.y = k * 2.3;
    aim.scale.x = k % 2 ? -1 : 1; // figures are drawn mirrored
    a.foreR.removeFromParent();
    const bent = new Object3D();
    bent.rotation.set(...turn);
    aim.add(bent);
    bent.add(roll);
    a.foreR.rotation.set(0, 0, 0);
    roll.add(a.foreR);
    cupTaken(a, false, 0.07);
    levelCups(a, 1);
    const up = thumbSide(a.handR);
    assert.ok(up.y > 0.995, `${k}: ${up.y}`);
    assert.ok(new Vector3(0, 1, 0).applyQuaternion(a.handR.quaternion).y >= Math.cos(0.701), 'a wrist bends no farther');
  }
});

test('a hand goes over to a cup and back in a moment, and only while it has one does the cup stand', () => {
  const a = someone([-1.4, 0, 0.4]);
  assert.equal(cupStands(a, false), 0);
  cupTaken(a, false, null);
  assert.equal(a.cups, undefined, 'nothing is kept of a hand that never held one');
  cupTaken(a, false, 0.08);
  assert.equal(cupStands(a, false), 0.08);
  assert.equal(cupStands(a, true), 0);
  levelCups(a, 0.1);
  const first = cupShare(a, false);
  assert.ok(first > 0 && first < 1);
  levelCups(a, 1);
  assert.equal(cupShare(a, false), 1);
  cupTaken(a, false, null);
  assert.equal(cupStands(a, false), 0);
  levelCups(a, 1);
  assert.equal(cupShare(a, false), 0);
});
