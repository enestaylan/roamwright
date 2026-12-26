import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bone, Vector3 } from 'three';
import { BICYCLE_AT } from '../geometry/vehicles/rider-on-bicycle.js';
import { PERSON_SKELETON, bindBody } from '../geometry/bodies/skeleton.js';
import { CROWD_BONE_OF, CROWD_CHEST } from '../geometry/people/crowd-weld.js';
import { handGirth } from '../geometry/people/figure-limbs.js';
import { posedHand } from '../geometry/people/hand-form.js';
import { cyclePose, phonePose } from '../motion/crowds/crowd-today-poses.js';
import { ANKLE, CHEST_AT, FOREARM, HEAD, HIPS, PALM, SHANK, SHOULDERS, THIGH, UPPER_ARM } from '../geometry/bodies/figure-bones.js';
import { handOf, tapPose } from '../motion/people/figure-fingers.js';
import { HAND_JOINTS } from '../geometry/people/hand-bones.js';
import { CRADLED, cradlePose, sidesOf } from '../motion/people/hand-grasp.js';

const rig = () => Array.from({ length: Math.max(17, CROWD_CHEST + 1) }, () => new Bone());

// The same bones by their names.
const bodyOf = bones => bindBody(PERSON_SKELETON, name => bones[CROWD_BONE_OF[name]]);

// Where a leg's ankle comes to, [y, z], by the turns of the root, the thigh and the shank; a turn forward swings a hanging limb back.
function ankleOf(bones, i) {
  const lean = bones[0].rotation.x,
    thigh = lean + bones[6 + i * 2].rotation.x,
    shank = thigh + bones[7 + i * 2].rotation.x,
    hipY = bones[0].position.y + HIPS * Math.cos(lean),
    hipZ = bones[0].position.z + HIPS * Math.sin(lean);
  return [hipY - THIGH * Math.cos(thigh) - SHANK * Math.cos(shank), hipZ - THIGH * Math.sin(thigh) - SHANK * Math.sin(shank)];
}

test('a rider keeps both feet on the pedals all the way round, and puts one down at a halt', () => {
  const { crank, pedal } = BICYCLE_AT,
    bones = rig();
  for (let turn = 0; turn < 1; turn += 0.05) {
    cyclePose(bodyOf(bones), turn, 0, 5);
    for (const i of [0, 1]) {
      const [y, z] = ankleOf(bones, i),
        angle = (turn + i / 2) * Math.PI * 2,
        away = Math.hypot(y - (crank[1] + pedal * Math.cos(angle) + ANKLE), z - (crank[2] + pedal * Math.sin(angle)));
      assert.ok(away < 0.14, `foot ${i} is ${away} m off its pedal at ${turn}`);
    }
  }
  cyclePose(bodyOf(bones), 0.3, 0, 0);
  assert.ok(Math.abs(ankleOf(bones, 0)[0] - ANKLE) < 0.03, 'the foot does not reach the road');
});

test("a rider's palms lie down on the handlebar, riding, slowing and at a halt", () => {
  const { grips } = BICYCLE_AT,
    bones = rig(),
    chest = bones[CROWD_CHEST];
  chest.position.y = CHEST_AT;
  bones[0].add(chest);
  for (const i of [0, 1]) {
    const [arm, forearm, hand] = [bones[2 + i * 2], bones[3 + i * 2], bones[13 + i]];
    arm.position.set((i ? 1 : -1) * 0.157, SHOULDERS - CHEST_AT, 0);
    forearm.position.y = -UPPER_ARM;
    hand.position.y = -FOREARM;
    chest.add(arm);
    arm.add(forearm);
    forearm.add(hand);
  }
  for (const speed of [5, 0.6, 0]) {
    cyclePose(bodyOf(bones), 0.2, 0, speed);
    bones[0].updateMatrixWorld(true);
    for (const i of [0, 1]) {
      const side = i ? 1 : -1,
        hand = bones[13 + i],
        // what a hand holds lies off the middle of its palm, which looks to the body where the arm hangs
        held = hand.localToWorld(new Vector3(-side * 0.03, -PALM, 0)),
        palm = new Vector3(-side, 0, 0).transformDirection(hand.matrixWorld);
      assert.ok(Math.hypot(held.y - grips[1], held.z - grips[2]) < 0.02, `hand ${i} is off the bar at ${speed} m/s`);
      assert.ok(held.x * side > 0.12 && held.x * side < grips[0], 'it is beside the bar');
      assert.ok(palm.y < -0.8, `the palm does not lie on it at ${speed} m/s`);
    }
  }
});

test('who looks at a telephone bends the head to it, and taps only with a free hand', () => {
  const bones = rig(),
    head = bones[HEAD];
  let [bent, tapped] = [0, 0];
  for (let t = 0; t < 60; t += 0.5) {
    bones[3].rotation.x = 0;
    phonePose(bodyOf(bones), t, 1, false);
    if (head.rotation.x > 0.3) bent++;
    assert.equal(bones[3].rotation.x, 0);
    phonePose(bodyOf(bones), t, 1, true);
    if (bones[3].rotation.x < -1) tapped++;
  }
  assert.ok(bent > 60 && tapped > 10, `${bent} bent, ${tapped} tapped of 120`);
});

// The skin of a hand in a pose, in the frame of the hand's bone.
function skinOf(pose, side) {
  const points = [],
    { at } = posedHand(handOf(), { way: pose.way.slice(), curl: pose.curl.slice() }, 'few');
  for (let k = 0; k < at.length; k += 3)
    if (at[k + 1] < -UPPER_ARM - FOREARM) points.push(new Vector3(-side * at[k], at[k + 1] + UPPER_ARM + FOREARM, at[k + 2]));
  return points;
}

test('who types on a telephone has the end of the first finger at its glass, and that hand clear of the other, narrow or broad', () => {
  const hand = handOf(HAND_JOINTS),
    types = tapPose(hand),
    typing = skinOf(types, -1),
    holding = skinOf(cradlePose(hand), 1),
    [, , last] = [0, 1, 2].map(k => new Vector3().fromArray(types.way, k * 3)), // (the hand's palm looks along +x here)
    first = typing.filter(at => Math.abs(at.z - hand.root[0][2]) < 0.014),
    tip = first.reduce((far, at) => (at.dot(last) > far.dot(last) ? at : far)),
    [through, across, along] = sidesOf(CRADLED),
    { at: middle, size } = CRADLED;
  for (const [breadth, w] of [
    [0.18, 0.9],
    [0.202, 1],
    [0.223, 1.12],
    [0.254, 1.3],
  ]) {
    const bones = rig();
    for (const i of [0, 1]) {
      const [arm, forearm, palm] = [bones[2 + i * 2], bones[3 + i * 2], bones[13 + i]];
      arm.position.set((i ? 1 : -1) * breadth, SHOULDERS, 0);
      forearm.position.y = -UPPER_ARM;
      palm.position.y = -FOREARM;
      palm.scale.setScalar(handGirth(w));
      arm.add(forearm);
      forearm.add(palm);
    }
    const ahead = [Infinity, -Infinity];
    for (let t = 25; t < 27; t += 0.1) {
      phonePose(bodyOf(bones), t, 1, true);
      for (const i of [0, 1]) bones[2 + i * 2].updateMatrixWorld(true);
      const end = bones[14].worldToLocal(bones[13].localToWorld(tip.clone())),
        off = [-end.x - middle[0], end.y - UPPER_ARM - FOREARM - middle[1], end.z - middle[2]],
        [over, beside, up] = [through, across, along].map(way => way[0] * off[0] + way[1] * off[1] + way[2] * off[2]);
      ahead[0] = Math.min(ahead[0], over - size[0] / 2);
      ahead[1] = Math.max(ahead[1], over - size[0] / 2);
      assert.ok(
        Math.abs(beside) < size[1] / 2 && Math.abs(up) < size[2] / 2,
        `breadth ${breadth}: it is beside the glass, ${beside}, ${up}`,
      );
    }
    assert.ok(ahead[0] > -0.004 && ahead[1] < 0.022, `breadth ${breadth}: it is ${ahead} m over the glass`);
    const other = holding.map(at => bones[14].localToWorld(at.clone())),
      near = Math.min(...typing.map(at => (at = bones[13].localToWorld(at.clone())) && Math.min(...other.map(to => to.distanceTo(at)))));
    assert.ok(near > 0.0005, `breadth ${breadth}: the hands are ${near} m from one another`);
  }
});
