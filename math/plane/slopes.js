/**
 * Slopes over a ground plan, as roofs have them: the plane through three points, and the long thin block that rides a ridge, each in the form that `solidUnder` (motion/solids/sloped-solid.js)
 * takes. Points are `[x, y, z]`, metres.
 *
 * ```js
 * import { barOver, planeThrough } from 'roamwright/math/plane/slopes.js';
 *
 * const [a, b, c] = planeThrough([0, 5, 0], [8, 5, 0], [0, 7, 3]); // a roof's slope, up from z = 0
 * console.log(a * 4 + b * 1.5 + c); // 6, halfway up
 * const ridge = barOver([0, 7, 3], [8, 7, 3], { half: 0.1, over: 0.07 }); // its ridge tiles
 * console.log(ridge.points.length);
 * ```
 *
 * @level matter
 * @need the plane of a roof that people, rain or birds come down on
 * @module
 */

/**
 * The plane through three points.
 *
 * @param {number[]} p `[x, y, z]`.
 * @param {number[]} q Another.
 * @param {number[]} r One not in line with them on the ground plan.
 * @returns {number[] | null} `[a, b, c]`: its height is a x + b z + c; `null` for one that stands upright.
 */
export function planeThrough(p, q, r) {
  const [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]] = [p, q, r];
  const flat = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0);
  if (Math.abs(flat) < 1e-6) return null;
  const a = ((y1 - y0) * (z2 - z0) - (y2 - y0) * (z1 - z0)) / flat,
    b = ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)) / flat;
  return [a, b, y0 - a * x0 - b * z0];
}

/**
 * A long thin block along a line: the tiles that ride a hip, the stones on a gable, a rail one may sit on.
 *
 * @param {number[]} from One end of the line.
 * @param {number[]} to Its other end, not straight over the first.
 * @param {object} size
 * @param {number} size.half Half its width, metres.
 * @param {number} size.over How far its head is over the line, square to it.
 * @param {number} [size.deep=0.3] How far its foot is under the lower end.
 * @returns {{ points: number[][], y0: number, slopes: number[][] }} What `solidUnder` takes.
 */
export function barOver(from, to, { half, over, deep = 0.3 }) {
  const [x0, y0, z0] = from,
    [x1, y1, z1] = to,
    long = Math.hypot(x1 - x0, z1 - z0),
    [ax, az] = [(x1 - x0) / long, (z1 - z0) / long],
    climb = (y1 - y0) / long,
    head = y0 + over * Math.hypot(1, climb),
    [outX, outZ] = [-az * half, ax * half];
  return {
    points: [
      [x0 + outX, z0 + outZ],
      [x1 + outX, z1 + outZ],
      [x1 - outX, z1 - outZ],
      [x0 - outX, z0 - outZ],
    ],
    y0: Math.min(y0, y1) - deep,
    slopes: [[climb * ax, climb * az, head - climb * (ax * x0 + az * z0)]],
  };
}
