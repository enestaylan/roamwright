/**
 * How somebody larger or heavier than a common person is built. A giant told by height and breadth alone is a stout man made larger, with a waist as broad as his chest and
 * a head too small for him; a few measures here give the rest that goes with them.
 *
 * ```js
 * import { giantBuild } from 'roamwright/geometry/people/giant-build.js';
 *
 * const troll = { person: {}, h: 1.5, w: 1.1, garb: 'fur', proportions: giantBuild({ heads: 6.4, shoulders: 1.25, chest: 1.2, waist: 1.05, limbs: 1.3, neck: 1.1 }) };
 * ```
 *
 * It goes with a breadth `w` of the look that is a well-made body's and not a stout one's.
 *
 * @level part
 * @need a giant, or a people heavier than others, who is not just a large man
 * @module
 */

/**
 * The proportions of one, for a look's `proportions` (body-proportions.js), each a share of a common person's.
 * Any other measure of a body is said beside these by its own name: `muscle`, `slope`, `hips`, `hands` …
 *
 * @param {object} told
 * @param {number} told.heads How many of its own heads tall it stands: 7.5 a common person's, 6 a big head's.
 * @param {number} [told.shoulders=1] The breadth of the shoulders,
 * @param {number} [told.chest=1] of the ribs,
 * @param {number} [told.waist=1] the girth of the waist,
 * @param {number} [told.limbs=1] and of the arms; legs, hands and neck grow with them, and less.
 * @returns {import('./body-proportions.js').BodyProportions}
 */
export function giantBuild({ heads, shoulders = 1, chest = 1, waist = 1, limbs = 1, ...more }) {
  const follow = share => 1 + share * (limbs - 1);
  return {
    heads,
    shoulders,
    chest,
    waist,
    arms: limbs,
    legs: follow(0.6),
    hands: follow(0.6),
    depth: 1 + 0.7 * (chest - 1),
    neck: follow(0.25),
    hips: 0.95,
    muscle: 0.85,
    ...more,
  };
}
