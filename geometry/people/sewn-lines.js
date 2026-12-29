/**
 * Where a garment's seams and edges run, told to its material as numbers at each of its points: a stitch is a millimetre broad and the
 * points of a cloth stand centimetres apart, so what is sewn is drawn between them by the light (rendering/materials/clothes-surface.js).
 *
 * `aSewn` holds four whole numbers, millimetres: how far in from the garment's nearest edge a point lies, how far short of the armhole (past it
 * less than 0),
 * its place across (from the middle before, and going on round the back), and its height, or on a sleeve its way down the arm.
 * `aCut` holds four bytes: what is sewn (`SEWN`, added up), which part of the garment it is (`PART`), the width of a rib or a hem in
 * millimetres, and the lowest place of what is fastened before, in centimetres.
 *
 * ```js
 * const { buttoned, zipped } = SEWN;
 * ```
 *
 * @level part
 * @need seams, hems, zips and buttons on clothes
 * @module
 */
import { armShare, downArm } from './body-build.js';
import { HIP_AT } from './body-form.js';

/** What is added to the breadth of a garment's hem where it is freshly ironed: no small creases, only the long folds a body makes. */
export const IRONED = 128;
/** What is added to the lowest place of a shirt's buttons where the strip of its buttonholes runs on up the one side of its opening. */
export const LAPS = 128;
/** What is sewn on a garment, as bits of a byte. */
export const SEWN = Object.freeze({ buttoned: 1, ribbed: 2, zipped: 4, jeans: 8, lapped: 16, pockets: 32, striped: 64, quilted: 128 });

/** Which part of a garment a point is of. */
export const PART = Object.freeze({ none: 0, trunk: 1, sleeve: 2, leg: 3, collar: 4, shoe: 5, sole: 6, strap: 7, button: 8 });

const MM = 1000,
  FURTHEST = 32000,
  ARMHOLE = 14, // how fast an arm's share of a point grows across the armhole, for each metre
  ROUND = 0.36; // metres across at which the way round the back comes back to the middle

const whole = metres => Math.max(-FURTHEST, Math.min(FURTHEST, Math.round(metres * MM)));

/**
 * The lines at a point of a garment of the trunk or of trousers.
 *
 * @param {import('./garment-sew.js').Cut} cut
 * @param {0 | 1} fem
 * @param {boolean} legs Whether it goes round each leg for itself.
 * @returns {function(number, number, number): { lines: number[], part: number }} Of a point of the sculpted body.
 */
export function linesOf(cut, fem, legs) {
  return (x, y, z) => {
    const arm = armShare(x, y, fem),
      hole = cut.armhole ?? 0.5,
      edge = cut.edge ? cut.edge(x, y, z) : Math.max(0, cut.keep(x, y, z));
    if (arm > hole) {
      const s = downArm(x, y, fem);
      return { lines: [edge, (hole - arm) / ARMHOLE, z, s].map(whole), part: PART.sleeve };
    }
    const side = x < 0 ? -1 : 1;
    if (legs)
      return {
        lines: [edge, FURTHEST, z > 0 ? x - side * HIP_AT[fem] : side * ROUND - (x - side * HIP_AT[fem]), y].map(whole),
        part: PART.leg,
      };
    return {
      lines: [edge, (hole - arm) / ARMHOLE, z > 0 ? x : side * (ROUND - Math.abs(x)), y].map(whole),
      part: PART.trunk,
    };
  };
}
