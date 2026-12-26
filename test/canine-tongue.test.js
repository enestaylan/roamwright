// A panting canine's tongue (geometry/animals/canine-tongue.js, motion/animals/creature-tongue.js): out over the lip while it pants, whole within the mouth while that is shut.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { canineBodies, canineRig } from '../geometry/animals/canine-body.js';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { BONE, rememberBoneRest } from '../motion/animals/quadruped-rig.js';

const BREEDS = ['wolf', 'streetDog', 'hound', 'redFox', 'lapdog'],
  SHUT = 0.1, // radians
  STEP = 1 / 30,
  flat = () => 0;

const actorOf = breed => {
  const { rig } = canineRig({ breed });
  return { rig, group: { scale: { y: 1 } }, pose: 'idle', seed: 0.3, x: 0, y: 0, z: 0, yaw: 0, fixY: null, speed: 0 };
};
const jawOpen = ({ rig }) => rig.bones[BONE.jaw].rotation.x + 1.1 * rig.gape;

// The lowest and the foremost point of what goes with a bone, as the rig is posed, metres.
function reach(skin, rig, joints, bone) {
  rig.bones[0].updateMatrixWorld(true);
  const at = new THREE.Vector3(),
    out = { low: Infinity, front: -Infinity };
  for (let v = 0; v < skin.aTag.length; v++) {
    if (skin.skinIndex[v * 4] !== bone || skin.skinWeight[v * 4] < 250) continue;
    at.fromArray(skin.position, v * 3).sub(new THREE.Vector3(...joints[bone]));
    rig.bones[bone].localToWorld(at);
    out.low = Math.min(out.low, at.y);
    out.front = Math.max(out.front, at.z);
  }
  return out;
}

test('a tongue is out only while the mouth is open, and it does come out', () => {
  for (const breed of BREEDS) {
    const a = actorOf(breed),
      tongue = a.rig.bones[BONE.tongue],
      rest = rememberBoneRest(tongue);
    assert.equal(tongue.parent, a.rig.bones[BONE.jaw], `${breed}: the tongue goes with the jaw`);
    let most = 0;
    for (let t = 0; t < 240; t += STEP) {
      caninePose(a, STEP, t, null, flat);
      const out = tongue.position.distanceTo(rest);
      if (jawOpen(a) < SHUT)
        assert.ok(out < 1e-6 && Math.abs(tongue.rotation.x) < 1e-6, `${breed}: caught between the teeth at ${t.toFixed(2)} s`);
      most = Math.max(most, tongue.rotation.x);
    }
    assert.ok(most > 0.6, `${breed}: it hangs ${most.toFixed(2)} rad over the lip`);
  }
});

test('at rest it lies behind the lower lip; panting, it hangs before it and below it', () => {
  for (const breed of BREEDS) {
    const a = actorOf(breed),
      { joints } = canineRig({ breed }),
      [, skin] = canineBodies({ breed });
    caninePose(a, STEP, 0, null, null);
    const lip = reach(skin, a.rig, joints, BONE.jaw),
      still = reach(skin, a.rig, joints, BONE.tongue);
    assert.ok(still.front < lip.front, `${breed}: ${still.front} is within ${lip.front}`);
    let t = 0;
    while (a.rig.bones[BONE.tongue].rotation.x < 0.8 && t < 400) caninePose(a, STEP, (t += STEP), null, flat);
    const jaw = reach(skin, a.rig, joints, BONE.jaw),
      out = reach(skin, a.rig, joints, BONE.tongue);
    assert.ok(
      out.front > jaw.front && out.low < jaw.low + 0.03,
      `${breed}: out to ${out.front}, down to ${out.low}, the jaw to ${jaw.low}`,
    );
  }
});

test('a dead one draws it in', () => {
  const a = actorOf('streetDog');
  a.pose = 'dead';
  for (let t = 0; t < 4; t += STEP) caninePose(a, STEP, t, null, null);
  assert.ok(a.rig.bones[BONE.tongue].rotation.x < 1e-3);
});
