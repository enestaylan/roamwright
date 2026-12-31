/**
 * An outline drawn round a part of a circle: the seat and the back of a round booth, a counter bent to a ring, the hood over it. Where the outline turns little its light runs on; where it turns sharply it has an edge.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { C } from 'roamwright/geometry/builder/primitives.js';
 * import { arcSweep, softened } from 'roamwright/geometry/props/arc-sweep.js';
 *
 * const kerb = softened([[2, 0], [2.3, 0], [2.3, 0.4], [2, 0.4]], 0.03); // metres from the middle, metres up
 * arcSweep(new GeometryBuilder(), kerb, { arc: Math.PI }, C(0x8a5a34));
 * ```
 *
 * @level matter
 * @need a counter, a bench, a canopy or a wall that follows a circle
 * @module
 */
import { writeShared } from './shared-corners.js';

const EDGE = 0.72, // the cosine of the turn from which an outline has an edge
  STEP = [0.13, 0.24, 0.5]; // radians of one piece, near, across a room and far

/**
 * The same outline with its corners taken off.
 *
 * @param {number[][]} outline `[out, up]`, metres, closed.
 * @param {number} ease How far each corner is taken off along both its sides, metres; at most a third of the shorter one.
 * @param {number} [turns=1] In how many pieces: more for what is stuffed.
 * @returns {number[][]} The new outline.
 */
export function softened(outline, ease, turns = 1) {
  return outline.flatMap((corner, i) => {
    const [before, after] = [outline.at(i - 1), outline[(i + 1) % outline.length]],
      off = other => {
        const [dx, dy] = [other[0] - corner[0], other[1] - corner[1]],
          long = Math.hypot(dx, dy) || 1,
          share = Math.min(ease, long / 3) / long;
        return [corner[0] + dx * share, corner[1] + dy * share];
      },
      [from, to] = [off(before), off(after)];
    return Array.from({ length: turns + 1 }, (_, k) => {
      const t = k / turns;
      return [0, 1].map(axis => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * corner[axis] + t * t * to[axis]);
    });
  });
}

/**
 * Draws one.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][]} outline Its section, `[out, up]` metres from the middle of the circle, round it from below outwards and up.
 * @param {object} o
 * @param {number} [o.arc=Math.PI] Radians it goes round. @param {number} [o.middle=0] Where the middle of that lies: 0 behind the centre, at -z, `Math.PI` before it.
 * @param {boolean} [o.closed=true] Whether the outline closes; an open one is a sheet, seen from the side its way turns right to.
 * @param {number} [o.steps] In how many pieces; else by `detail` (0 near, 1 across a room, 2 far). @param {number} [o.detail=0]
 * @param {(share: number, point: number) => [number, number]} [o.swell] At this share of the way round, how far this point of the outline stands out, metres, and how bright it is.
 * @param {number[]} color Linear.
 */
export function arcSweep(builder, outline, { arc = Math.PI, middle = 0, closed = true, steps, detail = 0, swell }, color) {
  const many = outline.length,
    pieces = steps ?? Math.max(2, Math.ceil(arc / STEP[detail])),
    sides = Array.from({ length: closed ? many : many - 1 }, (_, i) => {
      const [[r0, y0], [r1, y1]] = [outline[i], outline[(i + 1) % many]],
        long = Math.hypot(r1 - r0, y1 - y0) || 1;
      return [(y1 - y0) / long, (r0 - r1) / long];
    }),
    // each side by its two ends, which way each faces: as its neighbour does too, where the outline turns little
    facing = (side, other) => {
      if (!other || side[0] * other[0] + side[1] * other[1] < EDGE) return side;
      const sum = [side[0] + other[0], side[1] + other[1]],
        long = Math.hypot(...sum);
      return sum.map(value => value / long);
    },
    ends = sides.flatMap((side, i) => [
      { point: i, out: facing(side, closed || i ? sides.at(i - 1) : null) },
      { point: (i + 1) % many, out: facing(side, closed || i < sides.length - 1 ? sides[(i + 1) % sides.length] : null) },
    ]),
    corners = [],
    triangles = [];
  for (let k = 0; k <= pieces; k++) {
    const bearing = middle + (k / pieces - 0.5) * arc,
      [sin, cos] = [Math.sin(bearing), Math.cos(bearing)];
    for (const { point, out } of ends) {
      const [stands, tone] = swell?.(k / pieces, point) ?? [0, 1],
        [r, y] = [outline[point][0] + out[0] * stands, outline[point][1] + out[1] * stands];
      corners.push([sin * r, y, -cos * r, sin * out[0], out[1], -cos * out[0], tone]);
    }
    if (!k) continue;
    for (let i = 0; i < ends.length; i += 2) {
      const [c, a] = [k * ends.length + i, (k - 1) * ends.length + i];
      triangles.push(a, a + 1, c + 1, a, c + 1, c);
    }
  }
  if (closed && arc < Math.PI * 2 - 1e-3)
    for (const side of [-1, 1]) {
      const bearing = middle + (side * arc) / 2,
        [sin, cos] = [Math.sin(bearing), Math.cos(bearing)],
        first = corners.length,
        put = ([r, y]) => corners.push([sin * r, y, -cos * r, side * cos, 0, side * sin, 0.9]);
      // about its middle: an outline that bends in at one corner still closes
      put([0, 1].map(axis => outline.reduce((sum, point) => sum + point[axis], 0) / many));
      outline.forEach(put);
      for (let i = 0; i < many; i++) {
        const [a, b] = [first + 1 + i, first + 1 + ((i + 1) % many)];
        triangles.push(...(side > 0 ? [first, a, b] : [first, b, a]));
      }
    }
  writeShared(builder, corners, triangles, color);
}
