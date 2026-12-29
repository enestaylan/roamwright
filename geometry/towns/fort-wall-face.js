/**
 * The facing of a town's curtain walls and towers (`fort-city-walls.js`): by default a wall is one masonry, its body, coping
 * and merlons all in the wall's colour. A plan's `facing` builds a stone core faced in brick instead: the body stays in the
 * wall's own colour (the brick face, drawn in the town's stone builder), while the core's dressed stone shows where a faced
 * wall shows it, in a projecting footing course, the coping and merlons, and a string course round each tower, all in the
 * town's grey builder. Worker-safe.
 *
 * ```js
 * const isBrick = isFaced({ facing: { core: 0x8c8474 } });
 * ```
 *
 * @level matter
 * @need town walls with a stone core and a face of brick
 * @module
 */

import { dim } from '../../math/numbers/color.js';

/** Metres the footing course stands above the ground, and how far it projects beyond the face on every side. */
export const FOOTING = { rise: 1.4, out: 0.25 };
/** Metres a footing reaches below the lowest ground under it. */
const FOOTING_SINK = 2;
/** Height of a tower's string course in metres, and the share of the tower's height it runs at. */
const BAND = { h: 0.4, at: 0.62, out: 0.12 };

/**
 * A plan's facing as the wall builder reads it.
 * @param {{ facing?: { core: number } }} plan - Town plan; `facing.core` is the core stone's colour (hex).
 * @returns {boolean} Whether the plan's walls are a stone core faced in brick.
 */
export function isFaced(plan) {
  return !!plan.facing;
}

/**
 * The parts of a wall run or tower that a facing splits off the body: where the trim (coping, merlons, tower caps) is built
 * and in what colour, and the footing and string courses a faced wall adds. Unfaced, the trim is the body's own builder and
 * colour and the courses add nothing, so a plan with no facing builds exactly the parts it always did.
 * @param {{ p: object, stone: object, grey: object }} K - Town kit: its plan and its stone and grey builders.
 * @param {number[]} col - The wall's colour (linear RGB), the brick face's where the wall is faced.
 * @param {(hex: number) => number[]} color - Colour factory for the core's hex.
 * @returns {{ trim: object, col: number[], footing: Function, band: Function }} The trim's builder and colour;
 *   `footing(u, ground, z, w, d, ang)` lays a projecting course of core stone under a part `w` by `d` centred at (u, z) on
 *   ground height `ground`; `band(u, ground, h, z, w, d, ang)` a string course round a tower `h` high standing on `ground`.
 */
export function wallFace(K, col, color) {
  if (!isFaced(K.p)) return { trim: K.stone, col, footing: () => {}, band: () => {} };
  const core = color(K.p.facing.core);
  const grey = K.grey;
  return {
    trim: grey,
    col: core,
    footing(u, ground, z, w, d, ang = 0) {
      const out = 2 * FOOTING.out;
      grey.box(u, ground - FOOTING_SINK, z, w + out, FOOTING_SINK + FOOTING.rise, d + out, dim(core, 0.9), ang);
    },
    band(u, ground, h, z, w, d, ang = 0) {
      const out = 2 * BAND.out;
      grey.box(u, ground + h * BAND.at, z, w + out, BAND.h, d + out, dim(core, 1.04), ang);
    },
  };
}
