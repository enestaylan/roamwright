/**
 * One hand gives a thing to another: reach, take it over, draw back.
 *
 * ```js
 * const give = createContactTransition({ duration: 1.6, pose() {}, transfer() {} });
 * ```
 *
 * @level part
 * @need one hand that gives a thing to another
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';

/** The share of a hand-over at which the thing changes hands. */
export const TRANSFER_AT = 0.55;

/**
 * Reach a target, transfer an object once while in contact, then withdraw.
 * Fractions specify the end of the approach, the transfer, and the start of
 * withdrawal. Supply pose(weight, approach, phase) to drive a rig and transfer() to
 * change ownership. Advance the returned function with elapsed seconds.
 * It returns true when finished. Drop it to cancel without a late transfer.
 *
 * @param {object} o
 * @param {number} o.duration Seconds from the first reach to the end.
 * @param {number} [o.arriveAt=0.48] The share of it at which the hands meet.
 * @param {number} [o.transferAt=TRANSFER_AT] At which the thing changes hands.
 * @param {number} [o.leaveAt=0.64] At which they part.
 */
export function createContactTransition({ duration, pose, transfer, arriveAt = 0.48, transferAt = TRANSFER_AT, leaveAt = 0.64 }) {
  if (!(Number.isFinite(duration) && duration > 0 && 0 < arriveAt && arriveAt <= transferAt && transferAt <= leaveAt && leaveAt < 1))
    throw new RangeError('Expected positive duration and ordered contact fractions');
  let elapsed = 0,
    transferred = false;
  return function advance(deltaSeconds) {
    if (elapsed === duration) return true;
    elapsed = Math.min(duration, elapsed + Math.max(0, deltaSeconds));
    const phase = elapsed / duration;
    const approach = sstep(0, arriveAt, phase);
    const weight = approach * (1 - sstep(leaveAt, 1, phase));
    if (!transferred && phase >= transferAt) {
      // A slow frame can cross the entire hold. Establish contact before releasing.
      pose(1, 1, weight === 1 ? phase : transferAt);
      transferred = true;
      transfer();
      if (weight < 1) pose(weight, approach, phase);
    } else {
      pose(weight, approach, phase);
    }
    return elapsed === duration;
  };
}
