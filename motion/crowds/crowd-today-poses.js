/**
 * What people of today do that others did not, as poses of the crowd's rig (`crowd-pose.js`): look at a telephone, take a picture with it, wave to who goes by, and ride a
 * bicycle.
 *
 * ```js
 * const { length } = SNAP_MANNERS; // so many ways of taking a picture
 * ```
 *
 * @level part
 * @need people with a phone in the hand, taking pictures, waving or on a bicycle
 * @module
 */

import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { solveTwoBone } from '../../math/people/two-bone.js';
import { BICYCLE_AT } from '../../geometry/vehicles/rider-on-bicycle.js';
import { PALM } from '../../geometry/bodies/figure-bones.js';

const HEAD_DOWN = 0.42, // radians the head is bent over a telephone
  // The arm that holds it before the breast, so that its face looks to the eyes and its top is up, as it lies in the hand (hand-grasp.js,
  // CRADLED): the upper arm, the forearm's bend, the wrist's, the turn of the forearm and of the wrist, and the wrist's lean to a side
  HOLDS = [-0.02, -0.6, 0.43, -1.88, 0.55, 1.46, 0.04, -0.18],
  // the same arm with the telephone up before the eyes, its glass to them
  RAISED = [-1.081, -0.649, 0.435, -1.389, 0.722, 1.508, -0.246, -0.485],
  // and the other, the end of whose first finger is just over the glass and comes down on it, its hand clear of the one that holds it: for
  // shoulders of a common breadth, and how much more of each turn for each metre a shoulder stands further out
  TAPS = [0.128, -0.492, 0.128, -2.223, 0.368, -0.556, -0.202, -0.322],
  TAPS_BROADER = [-1.826, -7.074, 2.624, 0.076, 2.953, -6.615, -0.99, 1.681],
  COMMON_BREADTH = 0.2, // metres from the middle to a shoulder
  _taps = [],
  _leg = [0, 0];

function armTo({ side: s, upper, fore, hand }, q, sway, share) {
  turnTo(upper.rotation, q[0] + sway, s * q[1], s * q[2], share);
  turnTo(fore.rotation, q[3] + sway, s * q[5], 0, share);
  turnTo(hand.rotation, q[4], s * q[6], s * q[7], share);
}
function turnTo(rotation, x, y, z, share) {
  rotation.set(lerp(rotation.x, x, share), lerp(rotation.y, y, share), lerp(rotation.z, z, share));
}

/**
 * How far the free hand of somebody who looks at a telephone is at its glass.
 * @param {number} t Clock seconds.
 * @param {number} own The figure's phase.
 * @returns {number} 0 to 1.
 */
export const tapsAt = (t, own) => sstep(-0.1, 0.35, Math.sin(t * 0.23 + own * 1.9));

/**
 * Someone looking at the telephone in their right hand, standing or as they walk.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Of it `head`, `left` and `right` are turned.
 * @param {number} t Clock seconds.
 * @param {number} own The figure's phase.
 * @param {boolean} free Whether the left hand carries nothing: then it now and then taps.
 * @param {number} [share=1] How far they have come to it from the pose they are in.
 */
export function phonePose({ head, left, right }, t, own, free, share = 1) {
  const sway = Math.sin(t * 0.7 + own) * 0.03,
    // now and then they look up and round them
    up = sstep(0.8, 0.94, Math.sin(t * 0.31 + own * 2.7)),
    tap = free ? share * tapsAt(t, own) : 0;
  head.rotation.x = lerp(head.rotation.x, lerp(HEAD_DOWN + sway, 0.02, up), share);
  head.rotation.y = lerp(head.rotation.y, lerp(0.1, 0.5 * Math.sin(own * 5), up), share);
  armTo(right, HOLDS, sway * 0.4, share);
  if (tap > 0) {
    const broader = Math.abs(left.upper.position.x) - COMMON_BREADTH;
    for (let k = 0; k < TAPS.length; k++) _taps[k] = TAPS[k] + TAPS_BROADER[k] * broader;
    armTo(left, _taps, sway * 0.4 + 0.012 * Math.sin(t * 9 + own), tap); // (it sways with the hand that holds it)
  }
}

// The ways people take a picture: what the arm with the telephone adds to the one held up before the eyes (as `RAISED`), how far it is raised at all, how much of the other hand is at it,
// how far the back leans, and whether they are down on a knee.
const SNAPS = Object.freeze({
  eyes: { more: [0, 0, 0, 0, 0, 0, 0, 0], raised: 1, both: 0, back: -0.03, share: 0.3 },
  both: { more: [0.05, -0.03, 0, 0.06, 0, 0, 0, 0], raised: 1, both: 1, back: -0.06, share: 0.28 },
  breast: { more: [0, 0, 0, 0, 0, 0, 0, 0], raised: 0.5, both: 0.8, back: 0.05, share: 0.2 },
  high: { more: [-0.62, 0.1, 0, 0.5, 0.12, 0, 0, 0], raised: 1, both: 0, back: -0.12, share: 0.22 },
  knee: { more: [0.03, -0.02, 0, 0.03, 0, 0, 0, 0], raised: 1, both: 1, back: 0.02, share: 0 }, // (only for who is told so: a walker does not drop to it at once)
});

/** The ways to take a picture, for `snapPose`: held to the `eyes`, in `both` hands, at the `breast`, `high` over the others, from a `knee`. */
export const SNAP_MANNERS = Object.freeze(Object.keys(SNAPS));

// Which way is a figure's own, by its phase.
function mannerOf(own) {
  let left = (Math.abs(own) * 0.618) % 1;
  for (const name of SNAP_MANNERS) if ((left -= SNAPS[name].share) < 0) return name;
  return 'eyes';
}

// Down on the right knee, the left foot flat before them.
function kneelToAim({ root, legs, rig }) {
  const hipY = rig.thigh + 0.07;
  root.position.y = hipY - rig.hipHeight;
  for (const { side, thigh, shin, foot } of legs) {
    if (side > 0) {
      thigh.rotation.set(0.06, 0, side * 0.1);
      shin.rotation.x = 1.5;
      foot.rotation.set(1.1, 0, 0);
      continue;
    }
    solveTwoBone(_leg, rig.thigh, rig.shin, 0.34, rig.ankleHeight - hipY, 0.3, rig.thigh + rig.shin - 0.006, true);
    thigh.rotation.set(-_leg[0], 0, side * 0.12);
    shin.rotation.x = _leg[1];
    foot.rotation.set(_leg[0] - _leg[1], 0, 0);
  }
}

/**
 * Someone who takes a picture: the telephone in their right hand held up, each in their own way, and now and then brought down to be looked at.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Of it `head`, `chest`, `left` and `right` are turned; on a knee `root` and `legs` too.
 * @param {number} t Clock seconds.
 * @param {number} own The figure's phase.
 * @param {number} [up=0] Radians over level at which they aim.
 * @param {string} [manner] One of `SNAP_MANNERS`; without it the figure's own.
 */
export function snapPose(body, t, own, up = 0, manner = mannerOf(own)) {
  const { head, chest, left, right } = body,
    { more, raised, both, back } = SNAPS[manner] ?? SNAPS.eyes,
    pace = 0.24 + 0.2 * ((Math.abs(own) * 0.377) % 1), // no two look at what they have at the same time
    aims = sstep(-0.75, -0.6, Math.sin(t * pace + own * 3.1)),
    sway = Math.sin(t * 0.6 + own) * 0.02;
  head.rotation.x = lerp(HEAD_DOWN, 0.02 - up * 0.5 + (1 - raised) * 0.3, aims);
  head.rotation.y = lerp(0.1, 0, aims);
  if (chest) {
    chest.rotation.x += (back - up * 0.12) * aims;
    chest.rotation.y += 0.09 * Math.sin(own * 5.3);
  }
  for (let k = 0; k < RAISED.length; k++) _taps[k] = lerp(HOLDS[k], RAISED[k] + more[k], aims * raised);
  armTo(right, _taps, sway - up * 0.4 * aims * raised, 1);
  // the other hand at the telephone's far edge, a little under it
  if (left && both) {
    _taps[0] += 0.05;
    _taps[1] -= 0.06;
    armTo(left, _taps, sway - up * 0.4 * aims * raised, both * aims);
  }
  if (manner === 'knee') kneelToAim(body);
}

const WAVE = { every: 0.5, arm: [-0.35, 0, 2.35], fore: -0.5, swings: 0.42, pace: 6.2, sways: 0.09, dips: 0.035 }; // radians, metres, radians a second

/**
 * Someone who plays to whoever goes by: from foot to foot, one arm up and waving, then the other, both out between.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body `root`, `chest`, `head`, `left` and `right` are turned.
 * @param {number} t Clock seconds.
 * @param {number} own The figure's phase.
 */
export function beckonPose({ root, chest, head, left, right }, t, own) {
  const turn = Math.sin(t * WAVE.every + own),
    beat = Math.sin(t * 2.6 + own * 2);
  root.rotation.z = WAVE.sways * beat;
  root.position.y -= WAVE.dips * (0.5 - 0.5 * Math.cos(t * 5.2 + own * 4));
  chest.rotation.z = -WAVE.sways * 0.8 * beat;
  head.rotation.set(-0.05, 0.3 * turn, 0.12 * beat);
  for (const arm of [left, right]) {
    const waves = sstep(-0.15, 0.5, turn * arm.side),
      swing = WAVE.swings * Math.sin(t * WAVE.pace + own);
    arm.upper.rotation.set(lerp(-0.25, WAVE.arm[0], waves), 0, arm.side * lerp(0.55 + 0.1 * beat, WAVE.arm[2], waves));
    arm.fore.rotation.set(lerp(-0.7, WAVE.fore, waves), 0, arm.side * waves * swing);
    arm.hand.rotation.set(0, 0, arm.side * waves * swing * 0.5);
  }
}

const LEAN = [0.3, 0.16], // a rider's hips over their legs, and their back over the hips
  JOINT = 0.055, // the hip joint above the saddle
  SPREAD = 0.1, // half the breadth of the hips
  DOWN = { y: 0.86, z: -0.04 }, // the hips of one who has stopped, over the frame with a foot on the road
  // the hand on the bar: how far its back is bent down from level, how far its palm's middle stands off the bar's, and how much of the
  // quarter turn that lays the palm down the forearm makes (the wrist makes the rest)
  GRASP = { down: 0.35, off: 0.03, forearm: 0.95 },
  GRASPED = [
    PALM * Math.sin(GRASP.down) + GRASP.off * Math.cos(GRASP.down),
    GRASP.off * Math.sin(GRASP.down) - PALM * Math.cos(GRASP.down),
  ]; // the wrist from the bar, up and forward
const _arm = [0, 0];

/**
 * A rider on a bicycle whose middle is the figure's own place, the feet going round with the cranks.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body All of it is set: `root`, `chest`, `head`, `arms` and `legs`, by their lengths (`rig`, `chestAt`).
 * @param {number} turn How far round the cranks are, 0 to 1.
 * @param {number} shift The idle turn of the look, -1 to 1.
 * @param {number} speed Metres a second: at a halt a foot is put down.
 */
export function cyclePose({ root, chest, head, arms, legs, rig, chestAt }, turn, shift, speed) {
  const halted = sstep(0.9, 0.15, speed),
    { saddle, grips, crank, pedal, step } = BICYCLE_AT,
    hipY = lerp(saddle[1] + JOINT, DOWN.y, halted),
    hipZ = lerp(saddle[2], DOWN.z, halted),
    lean = lerp(LEAN[0], 0.12, halted),
    back = lerp(LEAN[1], 0.1, halted),
    trunk = lean + back;
  // the rig's root lies under the hips on the ground, and turns there
  const hips = rig.hipHeight;
  root.position.set(0, hipY - hips * Math.cos(lean), hipZ - hips * Math.sin(lean));
  root.rotation.set(lean, 0, 0);
  chest.rotation.set(back, 0, 0);
  head.rotation.set(-0.8 * trunk, 0.22 * shift, 0);
  for (const { side, thigh, shin, foot } of legs) {
    const right = side > 0,
      angle = turn * TAU + (right ? Math.PI : 0),
      stood = right ? 0 : halted, // the foot that goes to the road
      footY = lerp(crank[1] + pedal * Math.cos(angle) + rig.ankleHeight + 0.02, rig.ankleHeight, stood),
      footZ = lerp(crank[2] + pedal * Math.sin(angle) - 0.09, DOWN.z + 0.03, stood);
    solveTwoBone(_leg, rig.thigh, rig.shin, footZ - hipZ, footY - hipY, 0.36, rig.thigh + rig.shin - 0.006, true);
    thigh.rotation.set(-_leg[0] - lean, 0, side * lerp((step - SPREAD) / 0.8, 0.2, stood));
    shin.rotation.x = _leg[1];
    foot.rotation.set(_leg[0] - _leg[1] + 0.06, 0, 0);
  }
  for (const { side, upper, fore, hand, long, at } of arms) {
    const small = chestAt - hips,
      over = at[1] - chestAt,
      shoulderY = hipY + small * Math.cos(lean) + over * Math.cos(trunk),
      shoulderZ = hipZ + small * Math.sin(lean) + over * Math.sin(trunk);
    solveTwoBone(
      _arm,
      long[0],
      long[1],
      grips[2] + GRASPED[1] - shoulderZ,
      grips[1] + GRASPED[0] - shoulderY,
      0.2,
      long[0] + long[1] - 0.01,
    );
    const bent = _arm[0] + _arm[1] - (Math.PI / 2 - GRASP.down); // how far the forearm points above where the back of the hand does
    upper.rotation.set(-_arm[0] - trunk, 0, side * 0.16);
    fore.rotation.set(-_arm[1], -side * GRASP.forearm, 0);
    hand.rotation.set(0, -side * (Math.PI / 2 - GRASP.forearm), -side * bent);
  }
}
