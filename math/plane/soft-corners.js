/**
 * An outline with its corners rounded off, as kerbs are laid and worn: a map gives a corner by two or three points, a wheel or a foot goes round it on a curve.
 *
 * ```js
 * const lawn = softCorners([[0, 0], [30, 0], [30, 20], [0, 20]], 3); // its corners now go round over the last 3 m
 * const island = softCorners([[0, 0], [8, 0], [3, 5]], 0.7); // a traffic island
 * const pool = softCorners(told, Infinity, { upTo: 0.7 }); // an arc a map told in a few straight pieces is round again, and the true corners stay
 * const top = softCorners([[0, 0], [2, 0], [2, 1], [0, 1]], 0.05, { bend: 0.05 }); // a table top
 * ```
 *
 * @level part
 * @need the corners of a block, a lawn or a plaza rounded off
 * @module
 */

const HALF = 0.49; // of the way to the next corner at most, so that two curves never share a point

/**
 * @param {number[][]} outline `[x, z]`, metres, closed: its last point goes on to its first.
 * @param {number} reach From how many metres before a corner the curve begins; no more than half the way to the next corner.
 * @param {object} [o]
 * @param {number} [o.bend=0.1] Radians between two pieces of a curve at most: the less, the smoother and the more points.
 * @param {number} [o.upTo=Infinity] Radians a corner turns by from which it stays sharp.
 * @returns {number[][]} The outline, going the same way round. Corners that hardly turn stay as they are.
 */
export function softCorners(outline, reach, { bend = 0.1, upTo = Infinity } = {}) {
  const last = outline.length;
  return outline.flatMap((corner, i) => {
    const before = outline[(i + last - 1) % last],
      after = outline[(i + 1) % last],
      [ax, az] = [before[0] - corner[0], before[1] - corner[1]],
      [bx, bz] = [after[0] - corner[0], after[1] - corner[1]],
      [far, on] = [Math.hypot(ax, az), Math.hypot(bx, bz)];
    if (far < 1e-6 || on < 1e-6) return [corner];
    const turn = Math.PI - Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (far * on)))),
      pieces = Math.ceil(turn / bend);
    if (pieces < 2 || turn > upTo) return [corner];
    const [near, next] = [Math.min(reach, far * HALF) / far, Math.min(reach, on * HALF) / on];
    return Array.from({ length: pieces + 1 }, (_, k) => {
      const t = k / pieces,
        [p, q] = [(1 - t) * (1 - t) * near, t * t * next];
      return [corner[0] + ax * p + bx * q, corner[1] + az * p + bz * q];
    });
  });
}
