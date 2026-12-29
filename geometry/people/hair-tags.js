/**
 * The numbers by which a figure's material knows hair and draws its strands.
 *
 * ```js
 * const tag = thinHair(0.4); // far hair that covers so much of the skin
 * ```
 *
 * @level matter
 * @need hair on a beast or a hat of my own drawn with strands as a person's is
 * @module
 */

/**
 * The tags of hair on a figure: `HAIR_FAR` for hair seen from afar, `HAIR_NEAR` and up for near hair, with where across its strands a
 * point lies in the part after the point, and `SHORT_FUR` (to 4.5) for the fine hair of a body. `STRANDS` says how broad a band of
 * strands is, how often it repeats and how many locks there are to it. Far hair that thins out toward its edge goes up from `HAIR_FAR` to
 * `HAIR_THIN`, where none is left (`thinHair`). `isHair` tells whether a tag is one of them.
 */
const HAIR_FAR = 0.42,
  HAIR_THIN = 0.75,
  HAIR_NEAR = 3,
  SHORT_FUR = 4, // [4, 4.5) uses the near strands with the lower sheen and relief of fine body hair
  STRANDS = { span: 0.115, period: 0.25, clumps: 64 }, // clumps: how many locks' widths of strands there are to one of the fraction
  TAG_SLACK = 0.01, // how near a point's tag is to the far hair's to be hair
  // The next band is reserved for skin patterns.
  isHair = tag => (tag >= HAIR_NEAR && tag < SHORT_FUR + 0.5) || (tag > HAIR_FAR - TAG_SLACK && tag < HAIR_THIN + TAG_SLACK);

/**
 * The tag of far hair that covers so much of the skin.
 * @param {number} cover 0 for none to 1 for all.
 * @returns {number}
 */
const thinHair = cover => HAIR_THIN + (HAIR_FAR - HAIR_THIN) * Math.min(1, Math.max(0, cover));
export { HAIR_FAR, HAIR_NEAR, HAIR_THIN, SHORT_FUR, STRANDS, isHair, thinHair };
