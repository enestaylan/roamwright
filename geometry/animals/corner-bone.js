/**
 * Which bone a corner of a skin goes with.
 *
 * @level matter
 * @module
 */

/**
 * The bone that has the most of a corner.
 *
 * @param {{ skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number> }} skin Four bones and their shares for each corner.
 * @param {number} corner
 * @returns {number}
 */
export function boneOf({ skinIndex, skinWeight }, corner) {
  let most = corner * 4;
  for (let k = most + 1; k < corner * 4 + 4; k++) if (skinWeight[k] > skinWeight[most]) most = k;
  return skinIndex[most];
}
