/**
 * A limb of two bones in one plane: a leg from hip to ankle, an arm from shoulder to hand. For an end point (forward, up) from
 * the root joint, it finds how far the first bone swings from hanging straight down and how far the middle joint bends.
 *
 * ```js
 * const bend = [0, 0];
 * solveTwoBone(bend, 0.42, 0.44, 0.1, -0.78, 0.2, 0.85); // of a leg: how far the thigh swings and the knee bends
 * ```
 *
 * @level matter
 * @need a knee or an elbow that bends so that the foot or hand reaches a point
 * @module
 */
import { clamp } from '../numbers/scalar.js';

/**
 * Solves a two-bone limb in its plane, writing [swing, bend] into `out`.
 *
 * The swing is the first bone's angle from straight down, positive toward `forward`; the bend is the middle joint's, 0 when
 * the limb is straight. A middle joint that bends backward (an elbow: `bendsForward` false) leaves the first bone pointing
 * ahead of the target; one that bends forward (a knee) leaves it behind. The reach is clamped to `[nearest, farthest]`, so a
 * target out of reach gets the straightest limb pointing at it, and one too near gets the tightest bend allowed.
 * @param {number[]} out - Written: [swing, bend], radians.
 * @param {number} first - The first bone's length (thigh, upper arm).
 * @param {number} second - The second bone's length, to the end point (shin to the ankle, forearm to the hand).
 * @param {number} forward - The end point ahead of the root joint, in the bones' units.
 * @param {number} up - The end point above the root joint (negative below).
 * @param {number} nearest - The shortest reach allowed.
 * @param {number} farthest - The longest reach allowed (at most `first + second`).
 * @param {boolean} [bendsForward=false] - True for a joint that bends forward, like a knee.
 * @returns {number[]} `out`.
 */
export function solveTwoBone(out, first, second, forward, up, nearest, farthest, bendsForward = false) {
  const reach = clamp(Math.sqrt(forward * forward + up * up), nearest, farthest),
    bend = Math.acos(clamp((reach * reach - first * first - second * second) / (2 * first * second), -1, 1)),
    lag = Math.atan2(second * Math.sin(bend), first + second * Math.cos(bend));
  out[0] = bendsForward ? Math.atan2(forward, -up) + lag : Math.atan2(forward, -up) - lag;
  out[1] = bend;
  return out;
}
