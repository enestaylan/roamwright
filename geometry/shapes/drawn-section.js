/**
 * A section drawn along a path: a rim, a band, a wire, a strap, a moulding. The section may change from place to place, and has rounded
 * edges that keep their own facing, so that a glossy thing has a clear line of light along each.
 *
 * ```js
 * const ring = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2);
 * drawSection(into, ring.map(a => ({ at: [Math.cos(a), Math.sin(a), 0], u: [Math.cos(a), Math.sin(a), 0], v: [0, 0, 1], wide: 0.1, high: 0.2 })), { colour: [0.4, 0.3, 0.1], closed: true });
 * ```
 *
 * @level matter
 * @need a rim, a band or a wire that follows any line, with rounded edges
 * @module
 */
import { cross, unitInPlace } from '../../math/numbers/vectors.js';

const QUARTER = Math.PI / 2;

/**
 * A place on the path.
 * @typedef {object} SectionPlace
 * @property {number[]} at The middle of the section.
 * @property {number[]} u Which way it is `wide`, of unit length.
 * @property {number[]} v Which way it is `high`, of unit length and square to `u`.
 * @property {number} wide Its breadth.
 * @property {number} high Its height.
 * @property {number} [round=0.5] How round its edges are: 1 an oval, 0 sharp.
 */

// A quarter's points at a rounded corner of a box: [across, up, facing across, facing up], in halves of its breadth and height.
function outlineOf({ wide, high, round = 0.5 }, steps) {
  const r = Math.min(wide, high) * 0.5 * round,
    [a, b] = [wide / 2 - r, high / 2 - r],
    points = [];
  for (let quarter = 0; quarter < 4; quarter++)
    for (let i = 0; i <= steps; i++) {
      const angle = (quarter + i / steps) * QUARTER,
        [c, s] = [Math.cos(angle), Math.sin(angle)],
        [x, y] = [quarter === 1 || quarter === 2 ? -a : a, quarter > 1 ? -b : b];
      points.push([x + r * c, y + r * s, c, s]);
    }
  return points;
}

/**
 * Draws it.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} into
 * @param {SectionPlace[]} path
 * @param {object} options
 * @param {number[] | ((i: number, facing: number[]) => number[])} options.colour Linear; or by the place on the path and which way a point faces.
 * @param {boolean} [options.closed=false] Whether its end joins its beginning; one that does not is shut at both ends.
 * @param {number} [options.steps=2] How finely an edge is rounded.
 */
export function drawSection(into, path, { colour, closed = false, steps = 2 }) {
  const first = into.count / 3,
    around = 4 * (steps + 1),
    bone = into.bone ?? 0,
    corners = [],
    tint = typeof colour === 'function' ? colour : () => colour,
    // whether the section lies round the path as it goes, or its skin would face inward
    run = path[1].at.map((v, k) => v - path[0].at[k]),
    turned = cross(path[0].u, path[0].v).reduce((sum, v, k) => sum + v * run[k], 0) < 0,
    ring = (place, i, facing) => {
      for (const [x, y, c, s] of outlineOf(place, steps)) {
        const n = facing ?? unitInPlace([0, 1, 2].map(k => place.u[k] * c + place.v[k] * s));
        into.raw(...[0, 1, 2].map(k => place.at[k] + place.u[k] * x + place.v[k] * y), ...n, ...tint(i, n), bone);
      }
    },
    join = (a, b, c) => corners.push(...(turned ? [a, c, b] : [a, b, c]));
  path.forEach((place, i) => ring(place, i));
  for (let i = 0; i < path.length - (closed ? 0 : 1); i++) {
    const [a, b] = [i * around, ((i + 1) % path.length) * around];
    for (let k = 0; k < around; k++) {
      const l = (k + 1) % around;
      join(a + k, a + l, b + l);
      join(a + k, b + l, b + k);
    }
  }
  if (!closed)
    for (const end of [0, path.length - 1]) {
      const place = path[end],
        way = unitInPlace(cross(place.u, place.v)).map(v => v * (end ? 1 : -1) * (turned ? -1 : 1)),
        from = into.count / 3 - first;
      ring(place, end, way);
      for (let k = 1; k < around - 1; k++) {
        if (end) join(from, from + k, from + k + 1);
        else join(from, from + k + 1, from + k);
      }
    }
  into.triangles(first, corners);
}
