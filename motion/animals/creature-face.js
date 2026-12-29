/**
 * The small movements of a beast's face while it lives (motion/animals/creature-eyes.js has its eyes'): each ear turns by itself to what it hears and flicks at a fly,
 * and the nose works in short bursts, the pads and their whiskers with it. All of it is a function of the time and the beast's own seed.
 *
 * ```js
 * const ear = earHears(seconds, 0.3, 0); // the left one, 0 to 1
 * const nose = noseWorks(seconds, 0.3);
 * ```
 *
 * @level part
 * @need ears that turn to a sound and flick at flies, a nose that sniffs
 * @module
 */
import { TAU, sstep } from '../../math/numbers/scalar.js';

const SNIFFS = 3.4, // times a second the nose goes up and down in a burst,
  BURST = 0.62; // which begins where a slow wave has risen so far

/**
 * How far an ear turns out to what it hears, 0 to 1.
 *
 * @param {number} t Seconds.
 * @param {number} seed The beast's own, 0 to 1.
 * @param {number} side 0 the left ear, 1 the right: they listen one by one.
 * @returns {number} The share of its turn.
 */
const earHears = (t, seed, side) => sstep(0.3, 0.8, Math.sin(t * 0.37 + seed * 19 + side * 2.4));

/**
 * How an ear is thrown as it flicks, seldom and quickly.
 *
 * @param {number} t Seconds.
 * @param {number} seed
 * @param {number} side
 * @returns {number} -1 to 1.
 */
const earFlicks = (t, seed, side) => sstep(0.95, 1, Math.sin(t * (0.83 + 0.21 * side) + seed * 37 + side * 2)) * Math.sin(t * 24);

/**
 * How far the end of the muzzle is raised by the nose at work.
 *
 * @param {number} t Seconds.
 * @param {number} seed
 * @returns {number} 0 to 1.
 */
const noseWorks = (t, seed) => sstep(BURST, 0.9, Math.sin(t * 0.71 + seed * 53)) * (0.5 - 0.5 * Math.cos(t * TAU * SNIFFS));

export { earFlicks, earHears, noseWorks };
