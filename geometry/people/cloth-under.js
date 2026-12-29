/**
 * How high a garment stands along a line through it, for what is laid on it: a collar whose place is known from the points about it alone sinks into the cloth
 * wherever that rises between them, and its edge looks torn.
 *
 * @level part
 * @module
 */
import { cross, dot, minus } from '../../math/numbers/vectors.js';
import { armShare } from './body-build.js';

const DEEP = 0.03; // metres under and over a place that are looked at

/**
 * The cloth under what is laid on a garment about its neck and shoulders.
 *
 * @param {{ at: Float64Array, base: Float64Array, index: ArrayLike<number> }} made The garment on its wearer (garment-fit.js): its points, where each lies on
 *   the sculpted body, and its triangles.
 * @param {number} fem 0 for a man's body, 1 for a woman's.
 * @param {number} [from=1.2] The height on the sculpted body over which the garment is looked at, metres.
 * @returns {(place: number[], way: number[]) => number} For a place and a way out from the body, of length one: how far out from there the outermost cloth on that
 *   line is, metres, less than 0 where the place lies over it, or -Infinity where there is none within 3 cm.
 */
export function clothUnder({ at, base, index }, fem, from = 1.2) {
  const faces = [];
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t], index[t + 1], index[t + 2]];
    if (corners.some(i => base[i * 3 + 1] < from || armShare(base[i * 3], base[i * 3 + 1], fem) > 0.6)) continue;
    const [a, b, c] = corners.map(i => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]),
      middle = a.map((v, k) => (v + b[k] + c[k]) / 3);
    faces.push({
      a,
      along: minus(b, a),
      across: minus(c, a),
      middle,
      wide: Math.max(...[a, b, c].map(p => Math.hypot(...minus(p, middle)))),
    });
  }
  return (place, way) => {
    let out = -Infinity;
    for (const { a, along, across, middle, wide } of faces) {
      if (
        Math.abs(place[0] - middle[0]) > DEEP + wide ||
        Math.abs(place[1] - middle[1]) > DEEP + wide ||
        Math.abs(place[2] - middle[2]) > DEEP + wide
      )
        continue;
      // where the line goes through the triangle's plane, and whether that is within it (Möller and Trumbore 1997)
      const turned = cross(way, across),
        det = dot(along, turned);
      if (Math.abs(det) < 1e-12) continue;
      const to = minus(place, a),
        u = dot(to, turned) / det;
      if (u < 0 || u > 1) continue;
      const aside = cross(to, along),
        v = dot(way, aside) / det;
      if (v < 0 || u + v > 1) continue;
      const far = dot(across, aside) / det;
      if (Math.abs(far) < DEEP) out = Math.max(out, far);
    }
    return out;
  };
}
