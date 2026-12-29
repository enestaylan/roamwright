/**
 * Sine and cosine by a short series, for work done for thousands of things a frame: within 0.000005 of `Math.sin` and `Math.cos`, at a
 * fraction of their time. Angles are in whole turns (1 is once round), which is what a wave's phase mostly is already.
 *
 * ```js
 * const lift = sinTurn(seconds * 0.5); // half a turn a second
 * ```
 *
 * @level matter
 * @need sine and cosine for thousands of beasts or leaves each frame
 * @module
 */

/**
 * The sine of an angle in turns.
 * @param {number} turns The angle, any number of whole and part turns.
 * @returns {number} Between -1 and 1.
 */
export function sinTurn(turns) {
  let x = turns - Math.floor(turns + 0.5); // -0.5 to 0.5
  if (x > 0.25) x = 0.5 - x;
  else if (x < -0.25) x = -0.5 - x;
  const s = x * x;
  return x * (6.283185307 + s * (-41.34170224 + s * (81.60524928 + s * (-76.70585975 + s * 42.05869394))));
}

/**
 * The cosine of an angle in turns.
 * @param {number} turns The angle, any number of whole and part turns.
 * @returns {number} Between -1 and 1.
 */
export const cosTurn = turns => sinTurn(turns + 0.25);
