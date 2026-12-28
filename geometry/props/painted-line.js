/**
 * Flat lines of an even breadth written into a builder: the lines of a playing court, a marker's words on a board, the plan on a drawing table, a
 * border on a carpet. Corners are mitred, so a rectangle has whole ones.
 *
 * ```js
 * import { arcOf, paintedLine } from 'roamwright/geometry/props/painted-line.js';
 *
 * paintedLine(into, [[-7, 4], [7, 4], [7, -4], [-7, -4]], { wide: 0.05, closed: true, lies: true }, [1, 1, 1]);
 * paintedLine(into, arcOf(1.8), { wide: 0.05, closed: true, lies: true }, [1, 1, 1]);
 * ```
 *
 * @level part
 * @need lines painted on a floor, a board or a page: a court's, a car park's, a drawing's
 * @module
 */
import { writeShared } from '../props/shared-corners.js';

const SHARPEST = 2.5; // how far a mitred corner may reach, times half the breadth

/**
 * Points along an arc.
 *
 * @param {number} radius Metres.
 * @param {object} [options]
 * @param {number[]} [options.middle=[0, 0]] `[x, y]` metres.
 * @param {number} [options.from=0] Radians, from +x towards +y; `to` likewise. A whole ring leaves out its last point, which is its first.
 * @param {number} [options.to] A whole ring, if not said.
 * @param {number} [options.each=0.25] Radians from a point to the next, at most.
 * @returns {number[][]} The points.
 */
export function arcOf(radius, { middle: [x, y] = [0, 0], from = 0, to = Math.PI * 2, each = 0.25 } = {}) {
  const whole = Math.abs(to - from) > Math.PI * 2 - 1e-6,
    pieces = Math.max(1, Math.ceil(Math.abs(to - from) / each));
  return Array.from({ length: whole ? pieces : pieces + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / pieces;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });
}

/**
 * The two edges of a line of an even breadth, its corners mitred.
 *
 * @param {number[][]} points `[x, y]` metres, one after another.
 * @param {{ wide: number, closed?: boolean, trim?: number[] }} shape Its breadth, whether its end meets its start, and the `[low, high]` in y at which its
 *   corners and ends are cut off flat.
 * @returns {number[][][]} For each point its place on the edge to the left of the way, and on the right.
 */
export function lineEdges(points, { wide, closed = false, trim = [-Infinity, Infinity] }) {
  const n = points.length,
    half = wide / 2,
    wayOf = (a, b) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    };
  return points.map(([x, y], i) => {
    const before = closed || i ? wayOf(points[(i + n - 1) % n], points[i]) : null,
      after = closed || i < n - 1 ? wayOf(points[i], points[(i + 1) % n]) : null,
      [ax, ay] = before ?? after,
      [bx, by] = after ?? before,
      nx = -(ay + by) / 2,
      ny = (ax + bx) / 2,
      long = Math.hypot(nx, ny) || 1,
      reach = Math.min(SHARPEST, 1 / long) * half; // a mitre is longer the sharper its corner
    return [1, -1].map(side => [x + (nx / long) * reach * side, Math.min(trim[1], Math.max(trim[0], y + (ny / long) * reach * side))]);
  });
}

/**
 * Writes the line.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its paint.
 * @param {number[][]} points `[x, y]` metres, or `[x, z]` of a floor, one after another.
 * @param {object} shape
 * @param {number} shape.wide Metres broad.
 * @param {boolean} [shape.closed=false] Its end meets its start.
 * @param {boolean} [shape.lies=false] It lies and looks up, in place of standing and looking to +z.
 * @param {number} [shape.over=0.002] Metres it stands off what it is painted on.
 * @param {number[]} [shape.trim] `[low, high]` metres in y at which its corners and ends are cut off flat.
 * @param {boolean} [shape.solid=false] It is no paint but as thick as it stands off: a raised letter, a moulding.
 * @param {number[]} color Linear colour.
 */
export function paintedLine(builder, points, { wide, closed = false, lies = false, over = 0.002, trim, solid = false }, color) {
  const n = points.length,
    corners = [],
    triangles = [];
  if (n < 2) return;
  const put = ([x, y], out, [nx, ny, nz]) => corners.push(lies ? [x, out, y, nx, nz, ny, 1] : [x, y, out, nx, ny, nz, 1]),
    // [x, z] of a floor runs the other way round than [x, y] of a wall
    face = (a, b, c, d) => triangles.push(...(lies ? [a, c, b, a, d, c] : [a, b, c, a, c, d])),
    edges = lineEdges(points, { wide, closed, trim });
  for (const edge of edges) for (const point of edge) put(point, over, [0, 0, 1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b] = [i * 2, ((i + 1) % n) * 2];
    face(a, a + 1, b + 1, b);
  }
  if (solid) {
    const wall = (from, to) => {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (long < 1e-7) return;
      const first = corners.length,
        out = [(to[1] - from[1]) / long, -(to[0] - from[0]) / long, 0]; // to the right of the way from one to the other
      for (const [point, stands] of [[from, 0], [to, 0], [to, over], [from, over]]) put(point, stands, out); // prettier-ignore
      face(first, first + 1, first + 2, first + 3);
    };
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [one, two] = [edges[i], edges[(i + 1) % n]];
      wall(one[1], two[1]);
      wall(two[0], one[0]);
    }
    if (!closed) {
      wall(edges[0][0], edges[0][1]);
      wall(edges[n - 1][1], edges[n - 1][0]);
    }
  }
  writeShared(builder, corners, triangles, color);
}
