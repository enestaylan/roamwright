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
import { insidePolygon, polygonArea, stretchCrossing } from '../../math/plane/polygon.js';
import { hullOf } from '../../math/plane/taut-line.js';

const STRIDE = 0.4, // metres one goes at a time over what is laid before a door
  JOINED = 0.6, // metres at which two points of ways are one (`gradeWays`)
  MEETS = 0.35, // metres at which the ends of two flights are one place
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
 * Where one stands who has gone on from a door over steps that the house brings beside it, up to a street or down to a yard: a way to that door begins there, and not
 * with steps of its own next to them.
 *
 * @param {ReturnType<typeof footOfDoor>} foot Its `y` is how high one stands there; without it, it comes back as it is.
 * @param {{ from: number[], to: number[], width: number, y0?: number, y1?: number }[]} flights The house's own.
 * @param {{ near?: number, level?: number }} [o] Metres from the foot to where such steps begin, at most (`near`, 8), and metres that this may lie higher or lower than the foot (`level`, 0.15).
 * @returns {ReturnType<typeof footOfDoor>} The foot at the other end of the nearest of them that leads on the way the door looks, looking on from it; the same foot where there are none.
 */
export function pastSteps(foot, flights, { near = 8, level = 0.15 } = {}) {
  if (foot.y === undefined) return foot;
  // not those one has just come by, which lead back to the door
  const isOnward = (from, to) => (to[0] - from[0]) * foot.nx + (to[1] - from[1]) * foot.nz > 0.5 * apart(from, to);
  const [first] = flights
    .filter(({ y0, y1 }) => y0 !== undefined && y1 !== undefined)
    .flatMap(({ from, to, y0, y1, width }) => [
      { from, to, y0, y1, width },
      { from: to, to: from, y0: y1, y1: y0, width },
    ])
    .map(flight => ({ ...flight, away: apart(flight.from, [foot.x, foot.z]) }))
    .filter(({ away, y0, from, to }) => away < near && Math.abs(y0 - foot.y) < level && isOnward(from, to))
    .sort((a, b) => a.away - b.away);
  if (!first) return foot;
  const { from, to, y1, width } = first,
    long = apart(from, to) || 1,
    [nx, nz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  return { ...foot, x: to[0] + nx * OFF, z: to[1] + nz * OFF, nx, nz, y: y1, width };
}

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
      under = Math.min(cell * Math.SQRT2, run / 2), // it begins under the flight, which hides it: a whole square across, or a point held there dips the edge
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

// The two edges of a flight, each with the way out of it.
const endsOf = ({ from, to, width, widthTo = width, y0, y1, turnFrom, turnTo }) => {
  const run = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
    [ux, uz] = [(to[0] - from[0]) / run, (to[1] - from[1]) / run];
  return [
    { at: from, turn: turnFrom, y: y0, out: [-ux, -uz], width },
    { at: to, turn: turnTo, y: y1, out: [ux, uz], width: widthTo },
  ];
};
// A point of such an edge: `share` of the width from its middle, `far` metres before it.
const pointOf = ({ at: [x, z], out: [ox, oz], width }, share, far) => [
  x - oz * width * share + ox * far,
  z + ox * width * share + oz * far,
];

const apron = (end, reach) => [pointOf(end, -0.5, 0), pointOf(end, -0.5, reach), pointOf(end, 0.5, reach), pointOf(end, 0.5, 0)];

/**
 * Pave the last strip of verge between steps and a nearby kerb. The paving follows the ground, under the other paths and roads.
 * Only carry it out where the whole width meets the road, so a road alongside the steps never attracts a path.
 *
 * @param {object[]} flights As for `landingSlabs`, after fitting them clear of the roads.
 * @param {(x: number, z: number) => boolean} isOnRoad The surface that will cover the far edge.
 * @param {number} [reach=3] Farthest a kerb may be, in metres.
 * @returns {{ points: number[][] }[]} Areas for `layGround`, before other paving. Give them the finish of the landings.
 */
export function stairAprons(flights, isOnRoad, reach = 3) {
  const areas = [];
  for (const end of flights.flatMap(endsOf)) {
    if (end.turn || !isOnRoad(...pointOf(end, 0, reach))) continue;
    const count = Math.ceil(end.width / STRIDE);
    let across = true;
    for (let i = 0; i <= count; i++) {
      if (isOnRoad(...pointOf(end, i / count - 0.5, reach))) continue;
      across = false;
      break;
    }
    if (across) areas.push({ points: apron(end, reach) });
  }
  return areas;
}

/**
 * Landings of stone where the land cannot make one: between two flights that meet at an angle, whose edges leave a wedge open, and before an end that the ground
 * misses because it falls more steeply there than its points lie close. Each is as broad as its flight and exactly as high as that end.
 *
 * @param {{ from: number[], to: number[], width: number, y0: number, y1: number }[]} flights As `layGround` takes them.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground as it is drawn, landings worked in (`landingsOf`).
 * @param {number} [o.long=1] Metres from an end to the edge of its slab. @param {number} [o.off=0.05] Metres by which the ground may miss an end before it is given one.
 * @returns {{ points: number[][], y: number }[]} Areas for `layGround`; say what they are of. They belong before the roads, which then run over them.
 */
export function landingSlabs(flights, { heightAt, long = 1, off = 0.05 }) {
  const ends = flights.flatMap(endsOf),
    met = new Set(),
    slabs = [];
  ends.forEach((end, i) => {
    for (let j = i + 1; j < ends.length; j++) {
      const other = ends[j];
      const corner = end.turn && other.turn && apart(end.turn, other.turn) < MEETS;
      if ((!corner && apart(end.at, other.at) > MEETS) || Math.abs(end.y - other.y) > MEETS / 2) continue;
      met.add(i).add(j);
      const corners = [end, other].flatMap(edge => [pointOf(edge, -0.5, 0), pointOf(edge, 0.5, 0)]);
      // Carry the outer corner of the landing past both mouths, rather than cutting the platform diagonally across the turn.
      if (corner)
        for (const edge of [end, other]) {
          const far = apart(edge.at, edge.turn) + edge.width / 2;
          corners.push(pointOf(edge, -0.5, far), pointOf(edge, 0.5, far));
        }
      const points = hullOf(corners);
      if (points.length > 2 && Math.abs(polygonArea(points)) > 0.02) slabs.push({ points, y: end.y });
    }
  });
  ends.forEach((end, i) => {
    if (met.has(i) || ![-0.4, 0, 0.4].some(share => Math.abs(heightAt(...pointOf(end, share, 0.15)) - end.y) > off)) return;
    slabs.push({ points: apron(end, long), y: end.y });
  });
  return slabs;
}

const downhill = flight => (flight.y1 > flight.y0 ? { ...flight, from: flight.to, to: flight.from, y0: flight.y1, y1: flight.y0 } : flight);

/**
 * Flights that follow one another share one fall: from the foot of each the ground goes on, level or nearly, to the head of the next. By themselves, each set at the height of
 * the land it lies on, they would have it climb again between them. Each keeps its own rise; the row lies as near the land as it can.
 *
 * @param {{ from: number[], to: number[], width: number, y0: number, y1: number }[]} flights As `layGround` takes them.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The land.
 * @param {number} [o.far=24] Metres from a foot to the next head, at most. @param {number} [o.fall=0.012] Metres that the ground between falls to the metre.
 * @returns {object[]} The flights in their order; those of a row at their new heights.
 */
export function inOneFall(flights, { heightAt, far = 24, fall = 0.012 }) {
  const rows = flights.map(downhill),
    nextOf = rows.map(({ from, to, width }, i) => {
      const run = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
        [ux, uz] = [(to[0] - from[0]) / run, (to[1] - from[1]) / run];
      let best = null;
      rows.forEach((other, j) => {
        if (j === i) return;
        const [dx, dz] = [other.from[0] - to[0], other.from[1] - to[1]],
          on = dx * ux + dz * uz,
          aside = Math.abs(dx * uz - dz * ux),
          long = Math.hypot(other.to[0] - other.from[0], other.to[1] - other.from[1]) || 1,
          turns = ((other.to[0] - other.from[0]) * ux + (other.to[1] - other.from[1]) * uz) / long;
        if (on > 0.2 && on < far && turns > 0.8 && aside < (width + other.width) * 0.3 && (!best || on < best.on)) best = { j, on };
      });
      return best;
    }),
    follows = new Set(nextOf.filter(Boolean).map(({ j }) => j)),
    done = new Set();
  rows.forEach((_, i) => {
    if (follows.has(i) || !nextOf[i]) return;
    // down the row from its first head, taken as nought
    const chain = [];
    for (let k = i, y = 0; k !== undefined && !done.has(k); ) {
      const row = rows[k],
        next = nextOf[k];
      done.add(k);
      chain.push([row, y]);
      y -= row.y0 - row.y1 + (next ? next.on * fall : 0);
      k = next?.j;
    }
    const strays = chain.flatMap(([{ from, to, y0, y1 }, y]) => [heightAt(...from) - y, heightAt(...to) - (y - (y0 - y1))]),
      shift = strays.reduce((sum, one) => sum + one, 0) / strays.length;
    for (const [row, y] of chain) {
      const rise = row.y0 - row.y1;
      row.y0 = y + shift;
      row.y1 = row.y0 - rise;
    }
  });
  return flights.map((flight, i) =>
    done.has(i)
      ? { ...flight, y0: flight.y1 > flight.y0 ? rows[i].y1 : rows[i].y0, y1: flight.y1 > flight.y0 ? rows[i].y0 : rows[i].y1 }
      : flight,
  );
}

/**
 * A smooth ground through known heights: a paving between the steps, the kerbs and the doors it has to meet, without the land's own bumps.
 *
 * @param {number[][]} known `[x, z, y]` each, metres.
 * @param {{ soft?: number }} [o] How many metres round a known place its height is felt most: small ones make terraces, large ones a plain.
 * @returns {(x: number, z: number) => number} The height, for a grade's `y`.
 */
export const groundThrough =
  (known, { soft = 3 } = {}) =>
  (x, z) => {
    let sum = 0,
      weight = 0;
    for (const [kx, kz, y] of known) {
      const near = 1 / ((x - kx) ** 2 + (z - kz) ** 2 + soft * soft) ** 2;
      sum += y * near;
      weight += near;
    }
    return sum / weight;
  };
