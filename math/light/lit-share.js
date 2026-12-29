/**
 * The share of a town's lit windows that are lit at an hour: more as dusk deepens, fewer once the town sleeps (from about half past
 * ten to two in the morning, down to under half), a few more again before dawn, when the early risers light theirs.
 *
 * ```js
 * const share = litShare(1, 2 / 24); // by night, at two in the morning
 * ```
 *
 * @level part
 * @need the windows of a town to go dark one by one as people go to bed
 * @module
 */

import { sstep } from '../numbers/scalar.js';

/** The share of lit windows that go dark in the dead of night. */
export const SLEEPERS = 0.55;
/** The share of those lit again before dawn. */
export const EARLY_RISERS = 0.5;

/**
 * The share of windows lit now (0 to 1).
 * @param {number} night - How dark it is, 0 by day to 1 at night.
 * @param {number} dayFraction - The time of day, 0 to 1 (0.5 noon).
 * @param {number} [sleepers] - The share that go dark in the dead of night ({@link SLEEPERS}).
 * @param {number} [early] - The share of those lit again before dawn ({@link EARLY_RISERS}).
 * @returns {number} The share of windows lit.
 */
export function litShare(night, dayFraction, sleepers = SLEEPERS, early = EARLY_RISERS) {
  const sinceSix = (dayFraction * 24 + 6) % 24, // hours since six in the evening
    asleep = sstep(4.5, 8, sinceSix) * (1 - early * sstep(10.5, 11.5, sinceSix));
  return sstep(0.05, 0.9, night) * (1 - sleepers * asleep);
}
