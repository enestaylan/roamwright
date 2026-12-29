/**
 * How large the circles round a group of points may be before they meet, for spacing people, trees or tents once as they are laid out.
 *
 * ```js
 * const radii = circleClearances([{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 0, z: 7 }], 0.1);
 * ```
 *
 * @level matter
 * @need tents, trees or people spaced so that none touches another
 * @module
 */

/**
 * Largest radii that leave a fraction of each centre-to-centre distance clear. Positions are in the x-z plane. Calculate once when
 * laying out a group. A lone centre has unlimited clearance. Coincident centres have none.
 *
 * @param {Array<{ x: number, z: number }>} centres The points, metres.
 * @param {number} [gapFraction=0] The share of each distance left open between two circles, from 0 (they may touch) to under 1.
 * @returns {Float64Array} A radius for each centre, in their order. Every pair is compared, so it is for groups of hundreds, not
 *   thousands.
 */
export function circleClearances(centres, gapFraction = 0) {
  if (!(gapFraction >= 0 && gapFraction < 1)) throw new RangeError('gapFraction must be in [0, 1)');
  const nearestSq = new Float64Array(centres.length).fill(Infinity);
  for (let i = 0; i < centres.length; i++) {
    const centre = centres[i];
    for (let j = i + 1; j < centres.length; j++) {
      const neighbour = centres[j];
      const distanceSq = (centre.x - neighbour.x) ** 2 + (centre.z - neighbour.z) ** 2;
      nearestSq[i] = Math.min(nearestSq[i], distanceSq);
      nearestSq[j] = Math.min(nearestSq[j], distanceSq);
    }
  }
  const share = (1 - gapFraction) / 2;
  for (let i = 0; i < nearestSq.length; i++) nearestSq[i] = Math.sqrt(nearestSq[i]) * share;
  return nearestSq;
}
