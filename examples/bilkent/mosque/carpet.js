/**
 * The rows of the prayer carpet continue under the gallery and face the same way upstairs.
 * @module
 */

/** Metres between the stripes where each row stands. */
export const PITCH = 1.2;

const STRIPE = 0.1;

/** The narrow pale line finishes at each multiple of the pitch in the plan. */
export const CARPET = {
  surface: 'cloth',
  colour: 0x68574f,
  wear: 0.1,
  stripes: { surface: 'cloth', colour: 0xacaeb0, wide: [PITCH - STRIPE, STRIPE], along: 'x' },
};
