/**
 * Ways fitted to what stands round them: from the foot of a door's steps to the next way there is, past the houses between; and steps, a gate or a bridge as
 * broad as the gap they stand in. A map draws the lines of paths and knows neither. Worker-safe.
 *
 * ```js
 * import { fillGap, leadToWays } from 'roamwright/geometry/ground/fitted-ways.js';
 *
 * const { paths, ways } = leadToWays({
 *   doors: [{ x: 6, z: 8, nx: 0, nz: 1, width: 2 }], // where, and the way out of it
 *   ways: [{ line: [[-20, 20], [40, 20]], width: 3 }],
 *   houses: [[[0, 0], [0, 8], [12, 8], [12, 0]]],
 * });
 * paths[0].line; // [[6, 8], [6, 11], [6, 20]]; `ways[0].line` has that last point too, so that `gradeWays` joins the two
 *
 * const beds = [[[-9, 0], [-9, 9], [-4, 9], [-4, 0]], [[5, 0], [5, 9], [9, 9], [9, 0]]];
 * fillGap({ line: [[0, 3], [0, 5]], width: 2 }, { outlines: beds }); // { line: [[0.5, 3], [0.5, 5]], width: 9 }
 * ```
 *
 * @level part
 * @need a path from every door to the next way, and steps as broad as the place between two lawns
 * @module
 */
import { insidePolygon, stretchCrossing } from '../../math/plane/polygon.js';

const STRIDE = 0.4, // metres one goes at a time over what is laid before a door
  JOINED = 0.6, // metres at which two points of ways are one (`gradeWays`)
  SILL = 0.8, // metres from a door within which a wall is its own
  OFF = 0.05; // metres off a wall at which a line may begin

const lerp = ([ax, az], [bx, bz], share) => [ax + (bx - ax) * share, az + (bz - az) * share],
  apart = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

/**
 * Where one stands who has come out of a door and over what is laid before it: its paving, its porch, its steps.
 *
 * @param {{ x: number, z: number, nx: number, nz: number }} door Its middle and the way out of it, of length one, with whatever else is known of it.
 * @param {{ points: number[][], y?: number, width?: number }[]} laid What is laid there: outlines, and how high one stands at the end that is away from the door.
 * @param {number} [most=16] Metres one goes at the most.
 * @returns {{ x: number, z: number, nx: number, nz: number, out: number, y?: number, width?: number }} The same door at that foot, `out` metres before the wall, as high
 *   and as broad as the last thing one went over, where that says so.
 */
export function footOfDoor({ x, z, nx, nz, ...rest }, laid, most = 16) {
  let out = OFF,
    last = {};
  for (let on = OFF; on < most; on += STRIDE) {
    const under = laid.findLast(({ points }) => insidePolygon(points, x + nx * on, z + nz * on));
    if (!under) continue;
    out = on + STRIDE;
    last = { ...(under.y !== undefined && { y: under.y }), ...(under.width !== undefined && { width: under.width }) };
  }
  return { ...rest, ...last, x: x + nx * out, z: z + nz * out, nx, nz, out };
}

const crosses = (from, to, houses) =>
  houses.some(
    outline =>
      insidePolygon(outline, ...lerp(from, to, 0.5)) ||
      outline.some((corner, i) => stretchCrossing(from, to, corner, outline[(i + 1) % outline.length])),
  );

/**
 * @param {object} options
 * @param {{ x: number, z: number, nx: number, nz: number, width?: number }[]} options.doors Where each path begins, and the way out of it ({@link footOfDoor}).
 * @param {{ line: number[][], width?: number }[]} options.ways The ways there are, `[x, z]` points.
 * @param {number[][][]} [options.houses=[]] Outlines no path may go through.
 * @param {number} [options.out=3] Metres a path goes straight on before it turns.
 * @param {number} [options.most=60] Metres beyond which no way is looked for.
 * @param {number} [options.width=2.4] How broad a path is whose door says nothing.
 * @returns {{ paths: { line: number[][], width: number, door: number, way: number }[], ways: object[] }} The new paths, each with the numbers of its door and of the way it
 *   comes to; and the ways as they were, with a point where a path meets them. A door that stands on a way already, or finds none, has no path.
 */
export function leadToWays({ doors, ways, houses = [], out = 3, most = 60, width = 2.4 }) {
  const met = ways.map(way => ({ ...way, line: [...way.line] })),
    paths = [];
  doors.forEach((door, number) => {
    const foot = [door.x, door.z],
      ends = [];
    let isThere = false;
    met.forEach(({ line, width: broad = 0 }, way) => {
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]],
          long = apart(a, b);
        if (!long) continue;
        const nearest = ([x, z]) =>
          lerp(a, b, Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / long ** 2)));
        if (apart(nearest(foot), foot) <= broad / 2) isThere = true;
        // it goes straight on for some metres, or, where the way is nearer than that, right to it
        const ahead = Math.min(out, Math.max(0.5, apart(nearest(foot), foot) - 0.5)),
          turn = [foot[0] + door.nx * ahead, foot[1] + door.nz * ahead],
          end = nearest(turn),
          far = apart(turn, end),
          back = far ? ((end[0] - turn[0]) * door.nx + (end[1] - turn[1]) * door.nz) / far : 1;
        if (far <= most) ends.push({ turn, end, way, cost: far * (back < -0.3 ? 2.5 : 1) });
      }
    });
    if (isThere) return;
    ends.sort((a, b) => a.cost - b.cost);
    const best = ends.find(
      ({ turn, end }) => !crosses(lerp(foot, turn, Math.min(0.9, SILL / apart(foot, turn))), turn, houses) && !crosses(turn, end, houses),
    );
    if (!best) return;
    const { turn, end, way } = best;
    paths.push({ line: apart(turn, end) < JOINED ? [foot, end] : [foot, turn, end], width: door.width ?? width, door: number, way });
    joinAt(met[way].line, end);
    met.push(paths.at(-1)); // a door beside it may stand on this one
  });
  return { paths, ways: met.slice(0, ways.length) };
}

// Sets a point into a line, unless one is there.
function joinAt(line, point) {
  if (line.some(each => apart(each, point) < JOINED)) return;
  let at = 1,
    least = Infinity;
  for (let i = 1; i < line.length; i++) {
    const more = apart(line[i - 1], point) + apart(point, line[i]) - apart(line[i - 1], line[i]);
    if (more < least) [at, least] = [i, more];
  }
  line.splice(at, 0, point);
}

/**
 * Makes a flight, a gate or a bridge as broad as the place it stands in, and sets it in the middle of that.
 *
 * @param {{ line: number[][], width: number }} way Two points or more; the gap is measured square to the line from its first point to its last.
 * @param {object} round
 * @param {number[][][]} [round.outlines=[]] Beds, houses, pools: what it may reach up to.
 * @param {number[][][]} [round.lines=[]] Lines it may reach up to as well: a ramp beside it, a wall.
 * @param {number} [round.spare=0] Metres left free at both sides.
 * @param {number} [round.most=8] Metres from its line beyond which a side counts as open.
 * @param {number} [round.open] How far it reaches at an open side, metres from its line; half the breadth it has, unless given.
 * @returns {{ line: number[][], width: number }} With all else the way says.
 */
export function fillGap(way, { outlines = [], lines = [], spare = 0, most = 8, open = way.width / 2 }) {
  const { line } = way,
    [from, to] = [line[0], line.at(-1)],
    long = apart(from, to) || 1,
    left = [(to[1] - from[1]) / long, -(to[0] - from[0]) / long],
    sides = [
      ...outlines.flatMap(outline => outline.map((corner, i) => [corner, outline[(i + 1) % outline.length]])),
      ...lines.flatMap(each => each.slice(1).map((point, i) => [each[i], point])),
    ],
    reach = side => {
      let free = Infinity;
      for (const share of [0.02, 0.5, 0.98]) {
        const at = lerp(from, to, share),
          end = [at[0] + left[0] * side * most, at[1] + left[1] * side * most];
        for (const [a, b] of sides) {
          const hit = stretchCrossing(at, end, a, b);
          if (hit) free = Math.min(free, apart(at, hit.at));
        }
      }
      return free === Infinity ? open : Math.max(0.4, free - spare);
    },
    [one, other] = [reach(1), reach(-1)],
    by = (one - other) / 2;
  return { ...way, line: line.map(([x, z]) => [x + left[0] * by, z + left[1] * by]), width: one + other };
}

/**
 * The ground made to meet steps: a level landing at the head and the foot of each flight, as broad as it is, and the land beside it led down with it. Without them a
 * flight stands proud of its ground at one end and digs into it at the other, wherever the land falls across it.
 *
 * @param {{ from: number[], to: number[], width: number, y0: number, y1: number }[]} flights As `layGround` takes them, each told how high both its ends are.
 * @param {object} [o]
 * @param {number} [o.long=0.8] Metres from its last step to the end of a landing. @param {number} [o.spare=0.3] Metres a landing is broader on each side.
 * @param {number} [o.blend=2.5] Metres over which it runs out into the land. @param {number} [o.cell=0] How far apart the points are at which the land's height is held, metres:
 *   a landing that is to be seen reaches a whole square further.
 * @returns {object[]} Grades for `workedHeights` and for the lands that take them.
 */
export const landingsOf = (flights, { long = 0.8, spare = 0.3, blend = 2.5, cell = 0 } = {}) =>
  flights.flatMap(({ from, to, width, y0, y1 }) => {
    const run = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
      [ux, uz] = [(to[0] - from[0]) / run, (to[1] - from[1]) / run],
      half = width / 2 + spare + cell * 0.7,
      reach = long + cell,
      under = Math.min(cell * 0.7, run / 2), // it begins under the flight, which hides it
      landing = ([x, z], way, y) => ({
        ...{ y, blend, firm: true },
        points: [[-under, -half], [-under, half], [reach, half], [reach, -half]].map(([out, side]) => [x + ux * way * out - uz * side, z + uz * way * out + ux * side]), // prettier-ignore
      });
    return [
      landing(from, -1, y0),
      landing(to, 1, y1),
      { line: [[from[0], y0, from[1]], [to[0], y1, to[1]]], width, blend }, // prettier-ignore
    ];
  });
