/**
 * The clothes of a people under their own names: each a garment of the engine or of the world's with the numbers it is always cut to there, so that a look
 * names it with its colour alone.
 *
 * ```js
 * import { tailor } from 'roamwright/geometry/people/tailor.js';
 *
 * const { gown, sash } = tailor({ gown: { cut: 'robe', hem: 0.16, belted: 0.1 }, sash: { cut: 'sash', wide: 0.1 } });
 * const looks = [{ name: 'townsman', does: ['walk'], wears: [gown(0x713229), sash(0xa9843c, { end: 0 })] }];
 * ```
 *
 * @level part
 * @need the dress of a place or a time, used by many looks
 * @module
 */

/**
 * @param {Object<string, { cut: string }>} cuts By their names here: `cut`, the garment (garment-kinds.js), and any number it knows.
 * @returns {Object<string, (colour: number, own?: object) => object>} For each a function that gives a row of a look's `wears`, in that colour, with numbers of its
 *   own in place of the usual ones.
 */
export const tailor = cuts =>
  Object.fromEntries(Object.entries(cuts).map(([name, usual]) => [name, (colour, own) => ({ ...usual, colour, ...own })]));
