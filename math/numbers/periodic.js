/**
 * Sums on a circle: phases that run from 0 to 1 and start again, and angles, always by the shorter way round.
 *
 * ```js
 * const turn = wrapRadians(3.1 - -3.1); // a little to the left, not nearly all the way round
 * ```
 *
 * @level matter
 * @need the short way round from one angle, hour or phase to another
 * @module
 */

/**
 * `cycleDelta(from,to,period = 1)` returns the shortest signed displacement, with negative half turns.
 * `approachPhase(from,to,step,onArrival?)` advances a normalized clock phase on the shorter arc. Supply phases from
 * zero to one and a nonnegative maximum step in cycles. The optional callback runs when the remaining distance is
 * within that step.
 */
export function cycleDelta(from, to, period = 1) {
  const delta = to - from;
  return delta - Math.round(delta / period) * period;
}

/**
 * Advance a normalized phase towards its target by at most step. Snap exactly on arrival.
 *
 * @param {number} from The phase now, 0 to 1.
 * @param {number} to The phase to reach, 0 to 1.
 * @param {number} step The farthest it may move in this call, as a share of the round.
 * @param {() => void} [onArrival] Called in the call that reaches `to`.
 * @returns {number} The new phase, 0 to 1.
 */
export function approachPhase(from, to, step, onArrival) {
  const delta = cycleDelta(from, to);
  if (Math.abs(delta) <= step) {
    onArrival?.();
    return to;
  }
  return (from + Math.sign(delta) * step + 1) % 1;
}

/**
 * Wrap an angle in radians to its signed principal value in [-π, π].
 * Unlike cycleDelta, opposite half turns retain the sign of their sine.
 *
 * @param {number} angle Any angle, radians.
 * @returns {number} The same direction, from -π to π.
 */
export function wrapRadians(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
