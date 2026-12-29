/**
 * How a foot goes through the air from where it stood to where it will stand: it leaves the ground and comes down to it still, in its way as in
 * its height, so that no joint over it changes its speed at a corner. Worker-safe.
 *
 * ```js
 * const height = footHeight(0.5);
 * const along = footOnward(0.25);
 * ```
 *
 * @level matter
 * @need a step that leaves the ground and comes down without a jolt
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

const EARLY = 0.25, // how much sooner a carried foot gathers its way than it gives it up again: the body that has passed it draws it off
  LEAVES = 1.75, // how gently it leaves the ground: 1 at once,
  COMES_DOWN = 1.2; // and how gently it comes down: it is set down, and does not skim along

const sooner = share => share + EARLY * share * (1 - share);

/**
 * @param {number} share How far through its step it is, 0 to 1.
 * @returns {number} How far along its way, 0 to 1.
 */
export const footOnward = share => sstep(0, 1, sooner(share));

/**
 * @param {number} share How far through its step it is, 0 to 1.
 * @returns {number} How high, 1 at the top.
 */
export function footHeight(share) {
  const along = sooner(share);
  return (4 * along * (1 - along)) ** (along < 0.5 ? LEAVES : COMES_DOWN);
}
