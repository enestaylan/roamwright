/**
 * What a bird does in the air besides flapping and gliding (`bird-gaits.js`), as poses: it hangs on the spot on quick shallow beats, folds its wings and stoops, throws them up to
 * brake, leans into a turn, and draws them in where there is no room for them. Each writes a whole pose about the middle of the shoulders, so that any two mix, or changes one.
 *
 * The stoop is the closed M of an eagle's or a falcon's wings, the wrists by the head and the tips by the tail (Tucker, J. Exp. Biol. 201, 1998).
 *
 * @level part
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { beatWings, strokeOf } from './bird-gaits.js';
import { LEG, POSE, WING, levelPose } from './bird-pose.js';

const WINGS = [POSE.wing, POSE.wing + WING.count],
  LEGS = [POSE.leg, POSE.leg + LEG.count],
  HOVER = { lean: 0.62, stroke: 0.66, up: 0.16, legs: 0.12 }, // radians, of the stroke in level flight, radians, how far the feet come down
  BRAKE = { lean: 0.5, up: 0.42, legs: 0.6 };

// Brings the feet from under the tail towards where the bird would stand, `share` of the way.
function lowerLegs({ kind, stands }, pose, share) {
  for (const offset of LEGS) {
    pose[offset + LEG.x] = lerp(pose[offset + LEG.x], stands.foot[0], share);
    pose[offset + LEG.y] = lerp(pose[offset + LEG.y], -stands.y * 0.94, share);
    pose[offset + LEG.z] = lerp(pose[offset + LEG.z], stands.foot[2] + kind.tarsus * 0.4, share);
    pose[offset + LEG.pitch] = lerp(pose[offset + LEG.pitch], 0.5, share);
    pose[offset + LEG.curl] = 1 - share * 0.9;
  }
}

/**
 * Hanging on the spot: the trunk steep, the tail spread, the wings beating the air down and forward.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @param {number} phase 0 to 1, once round.
 * @returns {Float32Array} `pose`.
 */
export function hoverPose(frame, pose, phase) {
  levelPose(frame, pose);
  beatWings(frame.kind, pose, phase, strokeOf(frame.kind) * HOVER.stroke, HOVER.up);
  leanTrunk(frame, pose, HOVER.lean, 0);
  // the trunk rides on each stroke, and the head stays where it is
  const ride = frame.r * 0.16 * Math.cos((phase - 0.16) * Math.PI * 2);
  pose[POSE.y] -= ride;
  pose[POSE.headPitch] = 0;
  pose[POSE.tailFan] = 0.8;
  pose[POSE.tailPitch] = -0.28 - 0.06 * Math.sin(phase * Math.PI * 2);
  lowerLegs(frame, pose, HOVER.legs);
  return pose;
}

/**
 * Falling on what it hunts, its wings folded back along it and its tail shut.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function stoopPose(frame, pose) {
  levelPose(frame, pose);
  for (const offset of WINGS) {
    pose[offset + WING.flap] = 0.13;
    pose[offset + WING.twist] = 0.08;
    pose[offset + WING.flex] = 0.7;
    pose[offset + WING.hand] = -0.16;
    pose[offset + WING.load] = 0.03;
    pose[offset + WING.sweep] = -0.1;
  }
  pose[POSE.headZ] -= frame.neck * 0.12;
  return pose;
}

/**
 * Braking: the wings thrown up and forward against the air, the tail spread and down, the feet before it.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function brakePose(frame, pose) {
  levelPose(frame, pose);
  for (const offset of WINGS) {
    pose[offset + WING.flap] = BRAKE.up;
    pose[offset + WING.twist] = -0.34;
    pose[offset + WING.flex] = 0.1;
    pose[offset + WING.hand] = 0.1;
    pose[offset + WING.load] = 0.5;
    pose[offset + WING.sweep] = 0.26;
  }
  leanTrunk(frame, pose, BRAKE.lean, 0);
  pose[POSE.tailFan] = 1;
  pose[POSE.tailPitch] = -0.42;
  lowerLegs(frame, pose, BRAKE.legs);
  return pose;
}

/**
 * Turns the trunk of a pose of the air about its shoulders, and with it all that hangs on it: the root of the neck, the tail, the legs. The head goes where the neck takes it and
 * keeps its own bearing (`headPitch`, `headYaw`, `headRoll`), so that a bird can lean over and look level.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Changed.
 * @param {number} pitch How much further the nose goes up, radians.
 * @param {number} roll How far the side +x goes up, radians: it is the pose's whole roll.
 * @returns {Float32Array} `pose`.
 */
export function leanTrunk(frame, pose, pitch, roll) {
  const was = pose[POSE.lean],
    now = was + pitch;
  _turn[0] = Math.cos(was);
  _turn[1] = Math.sin(was);
  _turn[2] = Math.cos(now);
  _turn[3] = Math.sin(now);
  _turn[4] = Math.cos(roll);
  _turn[5] = Math.sin(roll);
  carry(pose, POSE.headX, 1);
  for (let side = 0; side < 2; side++) {
    carry(pose, LEGS[side] + LEG.x, side ? -1 : 1); // a foot of the second side is told as in a mirror
    pose[LEGS[side] + LEG.pitch] += pitch;
  }
  pose[POSE.lean] = now;
  pose[POSE.roll] = roll;
  return pose;
}
// The cosine and the sine of the trunk's lean as it was, of its lean as it is, and of its roll.
const _turn = new Float64Array(6);
// Takes a place told as three numbers from `at` on along with the trunk.
function carry(pose, at, mirror) {
  const x = pose[at] * mirror,
    up = pose[at + 1] - pose[POSE.y],
    along = pose[at + 2] - pose[POSE.z],
    y = up * _turn[0] - along * _turn[1], // as it lies on the trunk
    z = up * _turn[1] + along * _turn[0],
    lifted = x * _turn[5] + y * _turn[4];
  pose[at] = (x * _turn[4] - y * _turn[5]) * mirror;
  pose[at + 1] = pose[POSE.y] + _turn[2] * lifted + _turn[3] * z;
  pose[at + 2] = pose[POSE.z] - _turn[3] * lifted + _turn[2] * z;
}

/**
 * Trims the wings and the tail for a turn: the inner wing gives a little, the outer one reaches, and the tail is twisted into it.
 *
 * @param {Float32Array} pose Changed.
 * @param {number} roll How far the side +x is up, radians.
 */
export function trimForTurn(pose, roll) {
  const lean = clamp(roll, -1, 1);
  for (let side = 0; side < 2; side++) {
    const offset = WINGS[side],
      inner = Math.max(0, side ? lean : -lean),
      outer = Math.max(0, side ? -lean : lean);
    pose[offset + WING.flex] += 0.13 * inner;
    pose[offset + WING.flap] += 0.06 * inner - 0.03 * outer;
    pose[offset + WING.load] += 0.12 * outer + 0.06 * inner;
    pose[offset + WING.twist] += 0.05 * outer - 0.07 * inner;
  }
  pose[POSE.tailRoll] += 0.32 * lean;
}

/**
 * Draws the wings in and up, as a bird goes through a gap narrower than its span.
 *
 * @param {Float32Array} pose Changed.
 * @param {number} share 0 not at all to 1 as far as it can and still fly.
 */
export function narrowWings(pose, share) {
  if (share <= 0) return;
  for (const offset of WINGS) {
    pose[offset + WING.flex] = lerp(pose[offset + WING.flex], Math.max(0.52, pose[offset + WING.flex]), share);
    pose[offset + WING.flap] += 0.18 * share;
  }
}
