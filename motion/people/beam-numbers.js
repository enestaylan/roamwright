/**
 * How the round beams a falling body meets are written down (motion/people/body-beams.js gathers them, motion/people/body-fall.js is held out of them).
 *
 * @level part
 * @module
 */

/** Numbers to a beam: its two ends (x, y, z each), its radius, and 1 where it bears what comes to rest on it, 0 where that slides off. */
export const BEAM_NUMBERS = 8;
/** The most beams a falling body is held against at a time. */
export const BEAMS_MOST = 24;
