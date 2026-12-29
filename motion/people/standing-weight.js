/**
 * Which leg somebody rests on where they stand. People were watched standing for half an hour (Duarte and Zatsiorsky 1999, Motor
 * Control 3, 12; Duarte, Harvey and Zatsiorsky 2000, Ergonomics 43, 1759): the weight does not swing to and fro like a clock's; it
 * stays on one leg for a time that is never the same twice, goes over to the other in a second or so, often not all the way,
 * about two such changes of posture a minute; about once in 50 seconds it is taken off the leg for a moment and put back, a
 * fidget; and all the while it wanders a few millimetres.
 *
 * It is worked out from the clock and the person alone, so nothing is kept between frames, one person stands the same way at
 * every visit, and no two shift together.
 *
 * ```js
 * const side = standingWeight(seconds, 0.4); // 1 on one, -1 on the other
 * ```
 *
 * @level part
 * @need somebody who stands with the weight on one leg and then on the other
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { drawOf, wander } from '../bodies/wander.js';

const LOOSE = 0.35, // how far, of a hold's length, a shift comes before or after its even time
  OVER = [1.1, 0.7], // seconds a shift takes: from the first, up to the first and second together
  RESTS = [0.5, 0.42], // how far over the leg the weight rests, in the same way
  EVEN = [0.12, 0.34], // the share of the holds that are on both legs nearly alike, and how far over one the weight then is
  WANDERS = 0.08,
  WANDERS_EVERY = 2.6, // seconds
  FIDGETS_EVERY = 49, // seconds (Duarte and Zatsiorsky 1999: 49, give or take 16)
  FIDGET = [2, 1.2], // seconds one lasts, from the first, up to the first and second together
  FIDGET_OFF = 0.55; // the share of the weight it takes off the leg

// Where the weight rests after shift n.
const restsAt = (n, seed) => (n & 1 ? -1 : 1) * (drawOf(n, seed + 3.1) < EVEN[0] ? EVEN[1] : RESTS[0] + RESTS[1] * drawOf(n, seed + 1.7));

/**
 * Seconds a stander of this seed rests on one leg, taken over many: 22 to 36 (about two changes a minute).
 *
 * @returns {number} Seconds.
 */
export const standingHold = seed => 22 + 14 * drawOf(3, seed);

/**
 * How far into a fidget someone standing or sitting is: 0 but for two or three seconds in every fifty, 1 at its height.
 * @param {number} t - Clock seconds.
 * @param {number} seed - The person's own number.
 * @returns {number}
 */
export function fidgetAt(t, seed) {
  const u = t / FIDGETS_EVERY + seed * 11.3,
    n = Math.floor(u),
    lasts = FIDGET[0] + FIDGET[1] * drawOf(n, seed + 8.9),
    since = (u - n) * FIDGETS_EVERY - drawOf(n, seed + 7.7) * (FIDGETS_EVERY - lasts);
  return since > 0 && since < lasts ? sstep(0, 0.35 * lasts, since) * sstep(lasts, 0.5 * lasts, since) : 0;
}

/**
 * @param {number} t - Clock seconds.
 * @param {number} seed - The person's own number.
 * @param {number} [hold] - Seconds from one shift to the next, taken over many.
 * @returns {number} 1 with the weight all on one leg, -1 all on the other, 0 on both.
 */
export function standingWeight(t, seed, hold = standingHold(seed)) {
  const u = t / hold + seed * 7.31,
    slot = Math.floor(u),
    now = slot + 0.5 + LOOSE * (2 * drawOf(slot, seed) - 1),
    n = u >= now ? slot : slot - 1,
    since = (u - (n === slot ? now : n + 0.5 + LOOSE * (2 * drawOf(n, seed) - 1))) * hold,
    over = OVER[0] + OVER[1] * drawOf(n, seed + 5.3);
  return (
    lerp(restsAt(n - 1, seed), restsAt(n, seed), sstep(0, over, since)) * (1 - FIDGET_OFF * fidgetAt(t, seed)) +
    WANDERS * wander(t, seed + 0.19, WANDERS_EVERY)
  );
}
