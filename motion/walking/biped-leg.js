/**
 * Bends a person's leg so that the foot comes to a place, and lifts the heel of a leg left behind.
 *
 * ```js
 * const far = bentLegLength({ thigh: 0.45, shin: 0.44 }, 0.6); // from the hip to the ankle
 * ```
 *
 * @level matter
 * @need a knee bent so that the foot stands on the step
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { solveTwoBone } from '../../math/people/two-bone.js';

/**
 * The hip to the ankle of a leg whose knee is bent.
 *
 * @param {{ thigh: number, shin: number }} rig The leg's lengths.
 * @param {number} knee How far the knee is bent, radians; 0 straight.
 * @returns {number} In the lengths' own measure.
 */
export const bentLegLength = (rig, knee) =>
  Math.sqrt(rig.thigh * rig.thigh + rig.shin * rig.shin + 2 * rig.thigh * rig.shin * Math.cos(knee));

/**
 * Two-bone leg from hip to ankle in the fore-and-aft plane: for an ankle at (forward, up) from the hip, the thigh's and the knee's
 * rotation, written into out.
 *
 * @param {{ thigh: number, shin: number }} rig The lengths of the leg's bones.
 * @param {number} [minReach] The shortest a leg folds to.
 */
export function solveBipedLeg(out, rig, forward, up, minReach = Math.abs(rig.thigh - rig.shin)) {
  solveTwoBone(out, rig.thigh, rig.shin, forward, up, minReach, rig.thigh + rig.shin - 1e-4, true);
  out[0] = -out[0]; // the thigh's rotation turns it back for a positive angle
}
/**
 * Where a foot's ankle is from the point of its sole under the ankle when it lies flat.
 * @param {number[]} out - Forward and up, in figure units.
 * @param {object} rig - The leg's proportions; `rig.toes`, from the ball to the tips, where its toes bend.
 * @param {number} pitch - How far the sole is pitched, radians: about the ball of the foot with the heel up (more), about the heel with the toes up (less).
 * @param {number} slope - How far the ground itself pitches there, radians, toes down is more.
 * @param {number} [toes=0] - How far the toes have come up over their tips, the ball off the ground, radians.
 */
export function ankleOffset(out, rig, pitch, slope, toes = 0) {
  const cosPitch = Math.cos(pitch),
    sinPitch = Math.sin(pitch),
    tipped = toes > 0 && rig.toes > 0,
    forward =
      (tipped ? rig.toes * (1 - Math.cos(toes)) : 0) +
      (pitch >= 0
        ? rig.ballOffset - rig.ballOffset * cosPitch + rig.ankleHeight * sinPitch
        : -rig.heelOffset + rig.heelOffset * cosPitch + rig.ankleHeight * sinPitch),
    up =
      (tipped ? rig.toes * Math.sin(toes) : 0) +
      (pitch >= 0 ? rig.ballOffset * sinPitch + rig.ankleHeight * cosPitch : -rig.heelOffset * sinPitch + rig.ankleHeight * cosPitch);
  if (slope) {
    const cosSlope = Math.cos(slope),
      sinSlope = Math.sin(slope);
    out[0] = forward * cosSlope + up * sinSlope;
    out[1] = up * cosSlope - forward * sinSlope;
  } else {
    out[0] = forward;
    out[1] = up;
  }
}
const HEEL_RISES = 1.25; // radians a planted sole pitches at the most, the heel up
/**
 * How far a planted sole pitches for a leg `leg` long to reach the ankle from a hip `forward` and `up` of the spot the foot
 * stands on: a leg that is left behind lifts its heel, and does not pull the hips down. No less than `pitch`. `toes` as above.
 *
 * @param {{ ballOffset: number, ankleHeight: number, toes?: number }} rig The foot's own lengths.
 * @param {number} slope The ground's slope under the foot, radians.
 * @returns {number} The pitch, radians.
 */
export function heelRise(rig, pitch, slope, forward, up, leg, toes = 0) {
  const { ballOffset: ball, ankleHeight: high } = rig,
    c = slope ? Math.cos(slope) : 1,
    s = slope ? Math.sin(slope) : 0,
    tipped = toes > 0 && rig.toes > 0,
    // the hip from the ball of the foot, along the ground and off it
    z = forward * c - up * s - ball - (tipped ? rig.toes * (1 - Math.cos(toes)) : 0),
    y = forward * s + up * c - (tipped ? rig.toes * Math.sin(toes) : 0),
    far = Math.sqrt(z * z + y * y),
    foot = Math.sqrt(ball * ball + high * high),
    // the ankle goes round the ball of the foot until it is a leg's length from the hip
    apart = Math.acos(clamp((far * far + foot * foot - leg * leg) / (2 * far * foot), -1, 1));
  return clamp(Math.atan2(high, -ball) - Math.atan2(y, z) - apart, pitch, Math.max(pitch, HEEL_RISES));
}
