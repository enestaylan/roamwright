/**
 * The panels to the sun with which the flat roofs of works, offices and flats are covered: dark fields in rows along the longest wall, each tilted up a little from its outer edge, with ways between
 * them and a free rim, however the outline runs. One face a field, so that a hall of two hectares takes a few hundred. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { sunFields } from 'roamwright/geometry/towns/sun-fields.js';
 *
 * const faces = new CityFaces();
 * sunFields(faces, { points: [[0, 0], [0, 30], [60, 30], [60, 0]], y: 9 });
 * ```
 *
 * @level part
 * @need a flat roof covered with solar panels, seen from the air or from a higher house
 * @module
 */
import { polygonArea } from '../../math/plane/polygon.js';
import { GLOSS, OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const PANELS = { deep: 4, walk: 1.2, long: 9, gap: 0.6, edge: 1.4, foot: 0.25, rise: 0.4 }; // metres

// Where a line `v` metres inside the longest wall runs within the outline: pairs along that wall.
function spansAt(corners, v) {
  const cuts = [];
  corners.forEach(([u0, v0], i) => {
    const [u1, v1] = corners[(i + 1) % corners.length];
    if (v0 > v !== v1 > v) cuts.push(u0 + ((u1 - u0) * (v - v0)) / (v1 - v0));
  });
  cuts.sort((a, b) => a - b);
  return Array.from({ length: cuts.length >> 1 }, (_, i) => [cuts[2 * i], cuts[2 * i + 1]]);
}
const shared = (some, others) =>
  some.flatMap(([a, b]) => others.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])).filter(([from, to]) => to > from);

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to.
 * @param {object} roof
 * @param {number[][]} roof.points The outline of the roof, `[x, z]`, metres.
 * @param {number} roof.y Its height.
 * @param {number} [roof.colour=0x1b2334] The panels, 0xrrggbb.
 */
export function sunFields(faces, { points: told, y, colour = 0x1b2334 }) {
  const points = polygonArea(told) > 0 ? told : [...told].reverse(),
    { frame } = points
      .map((from, i) => wallFrame(from, points[(i + 1) % points.length], y))
      .reduce((best, side) => (side.length > best.length ? side : best)),
    corners = points.map(([x, z]) => {
      const [dx, dz] = [x - frame.x, z - frame.z];
      return [dx * frame.ax + dz * frame.az, -(dx * frame.nx + dz * frame.nz)];
    }),
    farthest = Math.max(...corners.map(([, v]) => v));
  faces.place(frame, OPEN_SKY);
  faces.use(SURFACE.paint, C(colour), 0.15, GLOSS);
  for (let v = PANELS.edge; v + PANELS.deep < farthest - PANELS.edge; v += PANELS.deep + PANELS.walk) {
    const rows = [0, 0.5, 1].map(share => spansAt(corners, v + PANELS.deep * share)).reduce(shared);
    for (const [from, to] of rows) {
      const long = to - from - 2 * PANELS.edge,
        count = Math.ceil(long / PANELS.long);
      if (long < 2) continue;
      for (let i = 0; i < count; i++) {
        const [u0, u1] = [from + PANELS.edge + (long * i) / count, from + PANELS.edge + (long * (i + 1)) / count - PANELS.gap],
          [low, high] = [PANELS.foot, PANELS.foot + PANELS.rise];
        faces.face([[u0, low, -v], [u1, low, -v], [u0, high, -v - PANELS.deep], [u1, high, -v - PANELS.deep]]); // prettier-ignore
      }
    }
  }
}
