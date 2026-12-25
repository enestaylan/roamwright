/**
 * A fixed ground for the tests of a land and what stands on it, with slopes and swells, so that foundations, steps and the tests of
 * a plot are all reached.
 * @module
 */

/**
 * Makes the ground: always the same for the same numbers.
 *
 * @param {number} side Heights to a side.
 * @param {object} [options]
 * @param {number} [options.height=6] Metres its middle lies at.
 * @param {{ metres: number, turn: number }} [options.across] The swells along a row: how high, and radians from one height to the next.
 * @param {{ metres: number, turn: number }} [options.down] The swells from row to row.
 * @returns {Float32Array} Metres, row by row, a square of `side` by `side`.
 */
export function rollingGround(side, { height = 6, across = { metres: 2, turn: 0.05 }, down = { metres: 3, turn: 0.031 } } = {}) {
  const heights = new Float32Array(side ** 2);
  for (let i = 0; i < heights.length; i++) {
    const column = i % side,
      row = (i / side) | 0;
    heights[i] = height + Math.sin(column * across.turn) * across.metres + Math.cos(row * down.turn) * down.metres;
  }
  return heights;
}
