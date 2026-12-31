/**
 * A long box of a town's faces that leans with the ground under it, its ends upright: a low wall on a slope, the rail of a fence from post to post. Worker-safe.
 *
 * ```js
 * import { leaningSlab } from 'roamwright/geometry/builder/city-lean.js';
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 *
 * const faces = new CityFaces();
 * faces.use(SURFACE.stone, [0.4, 0.36, 0.3], 0.5);
 * leaningSlab(faces, { long: 6, rise: 0.5, low: -0.35, over: 0.7, half: 0.17 });
 * ```
 *
 * @level matter
 * @need a low wall or a rail that follows a slope between two posts
 * @module
 */

/**
 * Lays its two sides, its top and its underside in the frame and the stuff that are set. Its ends are left open: a post or the next piece stands there.
 *
 * @param {import('./city-surface.js').CityFaces} faces
 * @param {object} o
 * @param {number} o.long Metres along the frame, from its beginning.
 * @param {number} [o.rise=0] How much higher its far end lies than its near one.
 * @param {number} o.low @param {number} o.over Its foot and its top over the line it follows. @param {number} o.half Half its thickness.
 */
export function leaningSlab(faces, { long, rise = 0, low, over, half }) {
  const point = (u, v, out) => [u, (rise * u) / long + v, out];
  for (const side of [1, -1]) {
    const [a, b] = side > 0 ? [0, long] : [long, 0];
    faces.face([point(a, low, side * half), point(b, low, side * half), point(a, over, side * half), point(b, over, side * half)]);
  }
  faces.face([point(0, over, half), point(long, over, half), point(0, over, -half), point(long, over, -half)]);
  faces.face([point(long, low, half), point(0, low, half), point(long, low, -half), point(0, low, -half)]);
}
