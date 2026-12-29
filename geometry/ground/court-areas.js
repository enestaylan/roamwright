/**
 * A playing court as areas of a laid ground: its floor to the fence, the court itself in a colour of its own and the lines of its game, by its rules' own measures. Worker-safe.
 * (`courtLines`, geometry/props/court-lines.js, paints the same lines on the floor of a hall.)
 *
 * ```js
 * import { courtAreas } from 'roamwright/geometry/ground/court-areas.js';
 *
 * const areas = courtAreas([[0, 0], [17, 0], [17, 36], [0, 36]], { court: 'tennis', floor: { colour: 0x6f9a78 }, play: { colour: 0x5f5f94 } }); // prettier-ignore
 * // layGround({ areas, ... })
 * ```
 *
 * @level part
 * @need a tennis, basketball or handball court outdoors, its floor and its painted lines in the ground
 * @module
 */
import { courtPlan } from '../props/court-lines.js';

const FLOOR = { surface: 'paint', colour: 0x6d8f74, wear: 0.4 },
  LINE = { surface: 'paint', colour: 0xe6e4dc, wear: 0.35 };

/**
 * @param {number[][]} points Its whole floor's outline, `[x, z]`; the court lies in the middle of it, along its longest side, smaller than its rules say where that has no room.
 * @param {object} o
 * @param {string | object} o.court As `courtPlan` takes it: `'tennis'`, `'basketball'`, ... or one of a world's own.
 * @param {object} [o.floor] What the floor is of, fields of an area. @param {object} [o.play] What it is of within the lines; as the floor unless given.
 * @param {object} [o.line] The paint of its lines. @param {number} [o.spare=1] Metres kept free between the lines and the floor's edge.
 * @returns {object[]} Areas for `layGround`, the later over the earlier; none has an edge.
 */
export function courtAreas(points, { court, floor = {}, play = null, line = {}, spare = 1 }) {
  const plan = courtPlan(court, 0.3),
    sides = points.map(([x, z], i) => {
      const [bx, bz] = points[(i + 1) % points.length];
      return [bx - x, bz - z, Math.hypot(bx - x, bz - z)];
    }),
    [dx, dz, far] = sides.reduce((longest, side) => (side[2] > longest[2] ? side : longest)),
    [ux, uz] = [dx / far, dz / far],
    [us, vs] = [points.map(([x, z]) => x * ux + z * uz), points.map(([x, z]) => z * ux - x * uz)],
    [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)],
    // it lies along the way in which the floor reaches farthest
    isAcross = v1 - v0 > u1 - u0,
    [long, wide] = isAcross ? [v1 - v0, u1 - u0] : [u1 - u0, v1 - v0],
    size = Math.min(1, (long - spare * 2) / plan.long, (wide - spare * 2) / plan.wide),
    [mu, mv] = [(u0 + u1) / 2, (v0 + v1) / 2],
    at = ([x, z]) => {
      const [u, v] = isAcross ? [mu - z * size, mv + x * size] : [mu + x * size, mv + z * size];
      return [u * ux - v * uz, u * uz + v * ux];
    },
    ground = { ...FLOOR, ...floor, edge: false },
    [a, b] = [plan.long / 2, plan.wide / 2];
  if (size <= 0) return [{ ...ground, points }];
  return [
    { ...ground, points },
    ...(play ? [{ ...ground, ...play, points: [[-a, -b], [a, -b], [a, b], [-a, b]].map(at) }] : []), // prettier-ignore
    ...plan.paths.map(({ points: path, closed }) => ({
      ...{ ...LINE, ...line, edge: false, width: plan.line },
      line: (closed ? [...path, path[0]] : path).map(at),
    })),
  ];
}
