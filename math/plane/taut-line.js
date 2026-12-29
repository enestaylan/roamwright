/**
 * A line drawn taut round points in a plane: what a belt, or cloth thrown over someone, first touches.
 *
 * ```js
 * const line = hullOf([[0, 0], [2, 0.2], [1, 1], [1, 0.4]]);
 * const far = reachOut(line, [1, 0.5], [1, 0]);
 * ```
 *
 * @level matter
 * @need the outline a belt, a rope or a cloth pulled tight makes round something
 * @module
 */
/**
 * The hull of points [x, y], round it one way (monotone chain).
 * @param {number[][]} points - Sorted in place.
 * @returns {number[][]}
 */
function hullOf(points) {
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    turnsIn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0,
    half = list => {
      const out = [];
      for (const p of list) {
        while (out.length > 1 && turnsIn(out[out.length - 2], out[out.length - 1], p)) out.pop();
        out.push(p);
      }
      out.pop();
      return out;
    };
  return [...half(sorted), ...half(sorted.reverse())];
}

/**
 * How far a hull reaches from a point within it.
 * @param {number[][]} line - hullOf's.
 * @param {number[]} middle
 * @param {number[]} way - Of unit length.
 * @returns {number}
 */
function reachOut(line, [mx, my], [wx, wy]) {
  // asked thousands of times for each person who is dressed: nothing is made in it
  let far = 0,
    p = line[line.length - 1];
  for (const q of line) {
    const px = p[0] - mx,
      py = p[1] - my,
      ex = q[0] - p[0],
      ey = q[1] - p[1],
      det = wy * ex - wx * ey;
    p = q;
    if (Math.abs(det) < 1e-9) continue;
    const t = (py * ex - px * ey) / det,
      s = (wx * py - wy * px) / det;
    if (t > far && s > -1e-3 && s < 1.001) far = t;
  }
  return far;
}

export { hullOf, reachOut };
