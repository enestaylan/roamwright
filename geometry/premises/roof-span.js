/**
 * Which way a roof runs over four corners. Both its slopes and the ground a visitor finds on them start at the same wall.
 *
 * ```js
 * const { wide } = roofSpan([[0, 0], [0, 6], [14, 6], [14, 0]], [0, 1]); // 14 metres across the ridge
 * ```
 *
 * @level part
 * @need the span across a vault or a ridge, even one turned across the shorter side
 * @module
 */

/**
 * @param {number[][]} outline Four corners in order, each `[x, z]`, metres.
 * @param {number[] | null} [along=null] The direction of the ridge, along the longer side unless told.
 * @returns {{ corners: number[][], long: number, wide: number }} The same corners beginning with an eave, its length and the distance to the other eave.
 */
export function roofSpan(outline, along = null) {
  if (outline.length !== 4) throw new RangeError('Give each span of the roof four corners');
  const sides = outline.map(([x, z], i) => {
    const [u, v] = outline[(i + 1) % 4],
      length = Math.hypot(u - x, v - z);
    return { length, score: along ? Math.abs((u - x) * along[0] + (v - z) * along[1]) / length : length };
  });
  const first = sides[0].score + sides[2].score >= sides[1].score + sides[3].score ? 0 : 1;
  return { corners: first ? [...outline.slice(1), outline[0]] : outline, long: sides[first].length, wide: sides[first + 1].length };
}
