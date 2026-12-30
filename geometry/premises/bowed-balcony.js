/**
 * A balcony whose corners go round in one bend: its slab, a solid parapet along its edge with a thin rail on it, and slender columns that carry one over another down to the ground. Built in the frame
 * of its wall; a front has such by `round` of its `balconies` (`FrontBalconies`). Worker-safe.
 *
 * ```js
 * import { CityFaces, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildBowedBalcony } from 'roamwright/geometry/premises/bowed-balcony.js';
 *
 * const faces = new CityFaces();
 * faces.place(wallFrame([0, 0], [12, 0], 0).frame);
 * buildBowedBalcony(faces, [2, 7], 3, { depth: 1.8, round: [0, 1.4], trim: { surface: SURFACE.render, colour: [0.8, 0.79, 0.75], wear: 0.3 } });
 * ```
 *
 * @level part
 * @need a balcony with a rounded corner, or a half-round one, on thin columns
 * @module
 */
import { SURFACE } from '../builder/city-surface.js';

const SLAB = 0.18, // metres
  RAIL = 0.019,
  STEP = Math.PI / 14; // radians of a bend to one face

// The edge of a balcony on the plan from its left end at the wall round to its right one: `at` along and out, `looks` the way it looks there, `far` metres along it.
function edgeOf([u0, u1], depth, round, inset = 0) {
  const [left, right] = round.map(radius => Math.min(radius, depth, (u1 - u0) / 2)),
    points = [{ at: [u0 + inset, 0], looks: [-1, 0] }],
    corner = (radius, u, side) => {
      const [middle, out] = [u - side * radius, depth - radius],
        steps = radius ? Math.max(2, Math.round(Math.PI / 2 / STEP)) : 0;
      if (!steps) {
        // square: each of its two sides keeps its own look
        const at = [u - side * inset, depth - inset];
        for (const looks of side < 0 ? [[-1, 0], [0, 1]] : [[0, 1], [1, 0]]) points.push({ at, looks }); // prettier-ignore
        return;
      }
      for (let i = 0; i <= steps; i++) {
        const turn = ((side < 0 ? i : steps - i) / steps) * (Math.PI / 2),
          looks = [side * Math.cos(turn), Math.sin(turn)];
        points.push({ at: [middle + looks[0] * (radius - inset), out + looks[1] * (radius - inset)], looks });
      }
    };
  corner(left, u0, -1);
  corner(right, u1, 1);
  points.push({ at: [u1 - inset, 0], looks: [1, 0] });
  let far = 0;
  return points.map((point, i) => {
    if (i) far += Math.hypot(point.at[0] - points[i - 1].at[0], point.at[1] - points[i - 1].at[1]);
    return { ...point, far };
  });
}

/**
 * Builds it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces The wall's frame set.
 * @param {number[]} across Its left and right, metres along the wall. @param {number} floor The height of its floor.
 * @param {object} o
 * @param {number} o.depth How far it stands out, metres. @param {number[]} [o.round=[1, 1]] The radius of its left and its right corner, metres; 0 for a square one.
 * @param {{ surface: number, colour: number[], wear: number }} o.trim What its slab and parapet are of.
 * @param {number} [o.parapet=0.82] How high the parapet is, metres. @param {number} [o.thick=0.1] And how thick.
 * @param {{ colour: number[], over: number } | null} [o.rail] A thin rail over the parapet, `over` metres; none unless given.
 * @param {{ at: number[], radius: number, foot: number, top: number } | null} [o.columns] Slender columns behind its edge, `at` metres along the wall, from the height `foot` to `top`; none unless given.
 */
export function buildBowedBalcony(
  faces,
  across,
  floor,
  { depth, round = [1, 1], trim, parapet = 0.82, thick = 0.1, rail = null, columns = null },
) {
  const outer = edgeOf(across, depth, round),
    inner = edgeOf(across, depth, round, thick),
    top = floor + parapet,
    strip = (list, low, high, side) => {
      for (let i = 0; i + 1 < list.length; i++) {
        const [a, b] = side > 0 ? [list[i], list[i + 1]] : [list[i + 1], list[i]];
        if (Math.abs(a.far - b.far) < 1e-4) continue;
        const put = ({ at: [u, out] }, v) => [u, v, out],
          look = ({ looks: [u, out] }) => [u * side, 0, out * side];
        faces.face([put(a, low), put(b, low), put(a, high), put(b, high)], [[a.far, low], [b.far, low], [a.far, high], [b.far, high]], [look(a), look(b), look(a), look(b)]); // prettier-ignore
      }
    },
    // a level face between one end of the edge and the other, in strips
    level = (list, v, side) => {
      for (let i = 0; i < Math.floor((list.length - 1) / 2); i++) {
        const [a, b, c, d] = [list[i], list.at(-1 - i), list[i + 1], list.at(-2 - i)].map(({ at: [u, out] }) => [u, v, out]);
        // seen from over it the wall lies behind
        faces.face(side > 0 ? [c, d, a, b] : [a, b, c, d]);
      }
    };
  faces.use(trim.surface, trim.colour, trim.wear);
  strip(outer, floor - SLAB, top, 1);
  strip(inner, floor, top, -1);
  for (let i = 0; i + 1 < outer.length; i++) {
    const [a, b, c, d] = [outer[i], outer[i + 1], inner[i], inner[i + 1]].map(({ at: [u, out] }) => [u, top, out]);
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 1e-4 || Math.hypot(c[0] - d[0], c[2] - d[2]) > 1e-4) faces.face([a, b, c, d]);
  }
  level(outer, floor - SLAB, -1);
  level(inner, floor, 1);
  if (rail) {
    const middle = edgeOf(across, depth, round, thick / 2);
    faces.use(SURFACE.metal, rail.colour, 0.35);
    for (let i = 0; i + 1 < middle.length; i++) {
      const [a, b] = [middle[i], middle[i + 1]].map(({ at: [u, out] }) => [u, top + rail.over, out]);
      if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 1e-4) faces.bar(a, b, RAIL);
    }
    let last = -1;
    for (const {
      at: [u, out],
      far,
    } of middle) {
      if (far - last < 0.9) continue;
      last = far;
      faces.bar([u, top - 0.01, out], [u, top + rail.over, out], 0.012);
    }
  }
  if (columns) {
    faces.use(trim.surface, trim.colour, trim.wear);
    for (const u of columns.at) faces.turned([u, columns.foot, depth - thick - columns.radius - 0.04], [[columns.radius, 0], [columns.radius, columns.top - columns.foot]], { sides: 12 }); // prettier-ignore
  }
}
