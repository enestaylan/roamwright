/**
 * The tones of a pile of beds for a ground painted by its points: a wave of the height paints every slope with one even stripe.
 *
 * ```js
 * const tone = bedTone(12.4 / 1.8, 5); // 12.4 m up, in beds of 1.8 m: -1 dark to 1 pale
 * ```
 *
 * @level matter
 * @need cliffs and slopes painted in the bands of the rock they are made of
 * @module
 */

const EDGE = 0.22; // over how much of a mean bed one tone goes over into the next

function lot(bed, salt) {
  const n = Math.sin(bed * 91.37 + salt) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * The tone of the bed at a height, no two beds of one thickness or tone: from a third of the mean to near twice it. Some lie together
 * as one, and a pile some twenty beds high is on the whole darker or paler than the next.
 *
 * @param {number} at - How high in the pile, in beds of the mean thickness: a height over that thickness, with whatever dips and bends it.
 * @param {number} [seed=0] - Another pile for another number.
 * @returns {number} From -1 to 1, nought on the average.
 */
export function bedTone(at, seed = 0) {
  const salt = seed * 0.618,
    footOf = bed => bed + (lot(bed, salt + 7.1) - 0.5) * 0.7,
    toneOf = bed => 1.5 * lot(bed, salt + 3.3) - 0.75 + 0.25 * Math.sin(bed * 0.31 + salt);
  const edge = Math.floor(at + 0.5),
    off = (at - footOf(edge)) / EDGE + 0.5,
    over = Math.min(1, Math.max(0, off)),
    under = toneOf(edge - 1);
  return under + (toneOf(edge) - under) * over * over * (3 - 2 * over);
}
