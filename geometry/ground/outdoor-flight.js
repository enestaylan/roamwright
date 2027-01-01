/**
 * Flights of steps in the open, of today's stone or concrete: any width, landings between, walls at their sides, rails. A flight knows how high one
 * stands on it at every point, so whoever climbs it stands on its steps, and it is laid into a ground (`layGround`) or built by itself. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { flightsAlong, layFlight, stairJunctions } from 'roamwright/geometry/ground/outdoor-flight.js';
 *
 * const faces = new CityFaces();
 * // before a door
 * layFlight({ from: [0, 3], to: [0, 0], y0: 0, y1: 0.6, width: 4, steps: 4 }).build(faces);
 * // up a park, with two landings, low walls and a rail in the middle
 * layFlight({
 *   ...{ from: [10, 20], to: [10, 0], y0: 0, y1: 3.6, width: 7, steps: 24, landings: [{ after: 8, long: 2 }, { after: 16, long: 2 }] },
 *   ...{ cheeks: { width: 0.4, rise: 0.3 }, rail: { at: [0.5] } },
 * }).build(faces);
 * // a lane that climbs between houses, in as many steps as it takes
 * for (const flight of flightsAlong([[20, 0, 20], [21, 2, 12], [24, 5, 0]], { width: 2.2, surface: 'stone' })) layFlight(flight).build(faces);
 * // a stair from the side meets the straight flight at a common landing
 * const stairs = [{ line: [[0, 0, 0], [0, 1, 8], [0, 2, 16]] }, { line: [[8, 0, 8], [0, 1, 8]] }];
 * const junctions = stairJunctions(stairs);
 * stairs.flatMap(({ line }) => flightsAlong(line, { width: 2.2, landing: 2.5, junctions, rail: {} }));
 * ```
 *
 * @level part
 * @need steps in the open: before a door, up a park or a lane, with landings, side walls and rails
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE } from '../builder/city-surface.js';
import { layTube, roundLine } from '../builder/city-tube.js';
import { paint } from '../builder/stuff.js';
import { buildStoneCap } from './area-edges.js';
import { railSolid } from './landing-rails.js';

const FOOT = 0.4, // metres below its foot or the lowest adjoining ground
  NOSE = 0.02, // metres a tread stands out over its riser
  SLAB = 0.05, // how thick that lip is
  WORN = 0.012, // metres its edge is rounded over by all who have stepped on it
  OFF = 0.015, // metres a straight step of a round flight lies within its bend at the most
  RISER = 0.16,
  TREAD = 0.32,
  STEEL = 0x8b8e90;

/**
 * @typedef {object} OutdoorFlight
 * @property {number[]} [turnFrom] Centre of the landing at a turn before this run. @property {number[]} [turnTo] And after it.
 * @property {number[][]} [walksFrom] Points `[x, z]` on paths joining the first landing. @property {number[][]} [walksTo] Likewise at the last.
 * @property {number[]} from `[x, z]`, the middle of its edge at one end. @property {number[]} to And at the other; either may be the higher.
 * @property {number} y0 The height at `from`, metres. @property {number} y1 And at `to`. In a ground both are the land's unless given.
 * @property {number} width Metres. @property {number} [widthTo] Its width at `to`, for one that spreads or narrows on its way. @property {number} steps How many risers.
 * @property {boolean} [returns=false] On a straight solid flight, wrap each tread round both ends up to the back. The width is at the foot.
 *   Each higher step is one tread narrower on each side. A landing after the last step lengthens its level top.
 * @property {{ after: number, long: number }[]} [landings=[]] Level places: after how many steps from its foot, and how long.
 * @property {{ width: number, rise: number, sides?: number[], surface?: string, colour?: number, cap?: import('./area-edges.js').StoneCap }} [cheeks] Walls at its sides, `rise` metres over the steps; `sides`
 *   -1 for the left of who climbs, 1 for the right, both unless given. A projecting granite `cap` is included in the rise.
 * @property {{ at?: number[], high?: number, every?: number, thick?: number, bars?: number, surface?: string, colour?: number }} [rail] Handrails, `at` shares of the width
 *   from the left (`[0, 1]`: one at each side), `high` over the steps, a post every so many metres, and so many bars under the hand's.
 * @property {string} [asBuilt] What shows its rails and cheeks to be just those told here, a photograph or a survey: `guardFlight` then adds none.
 * @property {number} [thick] How thick the stuff under its steps is, metres, for a flight one may stand under; down to the ground unless given.
 * @property {number} [treadColour] sRGB of the capping slabs and their rounded noses, otherwise the same as the risers.
 * @property {string} [surface='granite'] A name of `SURFACE`. @property {number} [colour] sRGB. @property {number} [wear=0.5]
 */

/**
 * Fit the cheeks and rails of an exposed stair before dividing a round one into sectors. Keep its own finishes and extra handrails.
 * Returning treads stay open at the sides, with rails along the top landing. A flight `asBuilt` keeps the rails and cheeks it tells, and no others.
 *
 * @param {OutdoorFlight | object} flight A straight flight, or the whole fan as `flightsRound` takes it.
 * @param {object} [o]
 * @param {number} [o.wide=5] Over this many metres add a middle rail. At a fan the width is along its outer arc.
 * @param {number} [o.width=0.2] Thickness of a cheek in metres.
 * @param {number} [o.rise=0.12] How far above the step it stands.
 * @returns {OutdoorFlight | object} A new row for `layFlight` or `flightsRound`.
 */
export function guardFlight(flight, { wide = 5, width = 0.2, rise = 0.12 } = {}) {
  if (flight.asBuilt) return flight;
  const { round, spread, from, to, rail, cheeks } = flight,
    breadth = round
      ? spread * Math.max(...[from, to].map(([x, z]) => Math.hypot(x - round[0], z - round[1])))
      : Math.max(flight.width, flight.widthTo ?? 0),
    at = new Set([0, ...(rail?.at ?? []), 1]);
  if (breadth > wide) at.add(0.5);
  const guarded = { ...flight, rail: { ...rail, at: [...at].sort((a, b) => a - b) } };
  if (!flight.returns) guarded.cheeks = { width, rise, ...cheeks, sides: [-1, 1] };
  return guarded;
}

/**
 * Lays a flight.
 *
 * @param {OutdoorFlight} flight
 * @returns {{ outline: number[][], middle: { x: number, z: number }, foot: number, top: number, begins: number[], stepAt: (x: number, z: number) => number,
 *   walls: { outline: number[][], topAt: Function }[], treads: () => {points: number[][], y: number}[], solids: object[], turns: object[] | null, build: (faces: import('../builder/city-surface.js').CityFaces, land?: { heightAt: Function, crossings: Function }) => void }} `begins` is where each step begins, metres from the foot, and the end of the last; `stepAt` is how high one stands on it; `walls` are its cheeks; `solids`
 *   its rails as `createSpaces().addSolids` takes them. `turns` holds side posts for `layLandingRails`. `build` adds its faces, down into `land` where given.
 *   `land.crossings(a, b)` gives distances along an edge at which the ground changes slope.
 *   `treads()` gives the plan and height of each step including any landing.
 * @example
 * const cheeks = { width: 0.3, rise: 0.4, cap: { high: 0.08, out: 0.03 } };
 * layFlight({ from: [0, 0], to: [0, 4], y0: 0, y1: 1.2, width: 3, steps: 8, cheeks });
 */
export function layFlight(flight) {
  const {
      width,
      steps,
      landings = [],
      returns = false,
      surface = 'granite',
      colour = 0x9b978f,
      treadColour = colour,
      wear = 0.5,
      cheeks = null,
      rail = null,
      thick = null,
      y0 = 0,
      y1 = 0,
    } = flight,
    climbs = y1 >= y0,
    [from, to] = climbs ? [flight.from, flight.to] : [flight.to, flight.from],
    [foot, top] = climbs ? [y0, y1] : [y1, y0],
    run = Math.hypot(to[0] - from[0], to[1] - from[1]),
    level = landings.reduce((sum, { long }) => sum + long, 0);
  if (!(run > level) || !(steps >= 1))
    throw new RangeError(`A flight of ${steps} steps needs more ground than its ${level} m of landings; it has ${run.toFixed(2)} m`);
  const [ux, uz] = [(to[0] - from[0]) / run, (to[1] - from[1]) / run],
    [nx, nz] = [-uz, ux], // to the right of who climbs
    ends = climbs ? [width, flight.widthTo ?? width] : [flight.widthTo ?? width, width], // at its foot and at its top
    halfAt = along => (ends[0] + ((ends[1] - ends[0]) * along) / run) / 2,
    // `share` of the half breadth there, and so many metres more
    sideAt = (share, more, along) => share * halfAt(along) + more,
    tread = (run - level) / steps,
    riser = (top - foot) / steps,
    begins = [0]; // where each tread begins along the flight
  for (let i = 1; i <= steps; i++) begins.push(begins[i - 1] + tread + (landings.find(({ after }) => after === i)?.long ?? 0));
  begins[steps] = run;
  // The top landing can be deep. Its length does not change the width of the steps beside it.
  const halfStep = i => width / 2 - i * tread;
  if (
    returns &&
    (halfStep(steps - 1) <= 0 || ends[0] !== ends[1] || cheeks || thick !== null || landings.some(({ after }) => after !== steps))
  )
    throw new RangeError('Returning steps need a solid straight flight with room for the top landing');
  const levelOf = (along, across = 0) => {
      let i = 0;
      while (i + 1 < steps && along >= begins[i + 1] && (!returns || across <= halfStep(i + 1))) i++;
      return foot + riser * (i + 1);
    },
    // the line its walls and rails follow: even over the steps, level over a landing
    line = [[0, foot + riser]];
  for (const { after, long } of [...landings].sort((a, b) => a.after - b.after)) {
    if (after >= steps) continue;
    const y = foot + riser * after,
      ends = begins[after];
    const start = begins[after - 1];
    if (start > line.at(-1)[0]) line.push([start, y]);
    line.push([start + long, y], [ends, y + riser]);
  }
  if (line.at(-1)[0] < begins[steps - 1]) line.push([begins[steps - 1], top]);
  line.push([run, top]);
  const lineAt = along => {
      let i = 1;
      while (i + 1 < line.length && along > line[i][0]) i++;
      const [a, b] = [line[i - 1], line[i]];
      return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (along - a[0]) / (b[0] - a[0] || 1)));
    },
    across = (u, along) => [from[0] + nx * u + ux * along, from[1] + nz * u + uz * along],
    strip = ([s0, m0], [s1, m1]) => [across(sideAt(s0, m0, 0), 0), across(sideAt(s0, m0, run), run), across(sideAt(s1, m1, run), run), across(sideAt(s1, m1, 0), 0)].reverse(), // prettier-ignore
    alongOf = (x, z) => (x - from[0]) * ux + (z - from[1]) * uz,
    sides = cheeks ? (cheeks.sides ?? [-1, 1]) : [],
    rails = rail ? (rail.at ?? [0, 1]).map(share => (share - 0.5) * 2) : [],
    railAt = (share, along) => share * ((returns ? halfStep(steps - 1) : halfAt(along)) - 0.06),
    inset = Math.min(0.07, run / 4),
    last = run - inset,
    { high = 0.95, every = 1.5, thick: bar = 0.045, bars = 0, surface: metal = 'metal', colour: shade = STEEL } = rail ?? {};
  let turns = null;
  if (rail && (flight.turnFrom || flight.turnTo)) {
    turns = [];
    for (const sign of [-1, 1]) {
      const turn = sign > 0 === climbs ? flight.turnTo : flight.turnFrom;
      if (!turn) continue;
      const along = sign > 0 ? last : inset,
        posts = new Map();
      for (const side of rails) if (Math.abs(side) === 1) posts.set(sign * side, across(railAt(side, along), along));
      turns.push({
        turn,
        walks: sign > 0 === climbs ? flight.walksTo : flight.walksFrom,
        posts,
        out: [sign * ux, sign * uz],
        half: railAt(1, along),
        y: sign > 0 ? top : foot,
        rail: { high, every, thick: bar, bars, surface: metal, colour: shade },
      });
    }
  }
  return {
    ...{ outline: strip([-1, 0], [1, 0]), surface, colour, foot, top, run, width, steps, from, to, begins },
    middle: { x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2 },
    stepAt: (x, z) => levelOf(alongOf(x, z), Math.abs((x - from[0]) * nx + (z - from[1]) * nz)),
    treads: () =>
      Array.from({ length: steps }, (_, i) => {
        const a = begins[i],
          b = returns ? run : begins[i + 1],
          near = returns ? halfStep(i) : halfAt(a),
          far = returns ? near : halfAt(b);
        return {
          points: [across(near, a), across(far, b), across(-far, b), across(-near, a)],
          y: foot + riser * (i + 1),
        };
      }),
    walls: sides.map(side => ({
      outline: side < 0 ? strip([-1, -cheeks.width], [-1, 0]) : strip([1, 0], [1, cheeks.width]),
      topAt: (x, z) => lineAt(alongOf(x, z)) + cheeks.rise,
    })),
    turns,
    solids: rails.map(share => railSolid(across(railAt(share, 0), 0), across(railAt(share, run), run))),
    build(faces, land) {
      // The ground can fall away at either corner or halfway along a wall, even when both ends meet their landings.
      let bottom = foot;
      if (land && thick === null) {
        const margin = cheeks?.width ?? 0,
          boundary = strip([-1, -margin], [1, margin]);
        for (const [i, a] of boundary.entries()) {
          const b = boundary[(i + 1) % boundary.length],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            length = Math.hypot(dx, dz);
          bottom = Math.min(bottom, land.heightAt(...a));
          for (const at of land.crossings(a, b))
            bottom = Math.min(bottom, land.heightAt(a[0] + (dx * at) / length, a[1] + (dz * at) / length));
        }
      }
      const base = bottom - FOOT;
      // seen by who stands before it: along it to the right of who climbs, out of it towards them
      faces.place({ x: from[0], y: 0, z: from[1], ax: nx, az: nz, nx: -ux, nz: -uz }, OPEN_SKY);
      const stone = paint(faces, colour),
        cap = treadColour === colour ? stone : paint(faces, treadColour);
      faces.use(SURFACE[surface], stone, wear, Math.round(Math.abs(from[0] * 7 + from[1] * 13)) & 255);
      if (returns) {
        // Each stone extends back to the wall. The nose turns the corner with no diagonal seam.
        for (let i = 0; i < steps; i++) {
          const y = foot + riser * (i + 1),
            half = halfStep(i),
            face = -begins[i];
          faces.colour = stone;
          faces.shade = 0.8;
          faces.slab([-half, half], [i ? y - riser : base, y - SLAB], [-run, face], SIDE.front + SIDE.left + SIDE.right);
          faces.shade = 1;
          faces.colour = cap;
          faces.slab([-half - NOSE, half + NOSE], [y - SLAB, y], [-run, face + NOSE], SIDE.top + SIDE.front + SIDE.left + SIDE.right);
        }
      } else {
        for (let i = 0; i < steps; i++) {
          const y = foot + riser * (i + 1),
            [near, far] = [halfAt(begins[i]), halfAt(begins[i + 1])];
          faces.colour = stone;
          faces.shade = 0.8;
          faces.panel(-near, i || thick !== null ? y - riser : base, near, y - SLAB, -begins[i]);
          faces.shade = 1;
          faces.colour = cap;
          if (ends[0] === ends[1])
            faces.slab(
              [-near, near],
              [y - SLAB, y],
              [-begins[i + 1], -begins[i] + NOSE - WORN],
              SIDE.top + (sides.includes(-1) ? 0 : SIDE.left) + (sides.includes(1) ? 0 : SIDE.right),
            );
          const [front, back] = [-begins[i] + NOSE, -begins[i + 1]];
          faces.panel(-near, y - SLAB, near, y - WORN, front);
          faces.face([[-near, y - WORN, front], [near, y - WORN, front], [-near, y, front - WORN], [near, y, front - WORN]], null, [[0, 0, 1], [0, 0, 1], [0, 1, 0], [0, 1, 0]]); // prettier-ignore
          if (ends[0] !== ends[1]) {
            faces.face([[-near, y, front - WORN], [near, y, front - WORN], [-far, y, back], [far, y, back]]); // prettier-ignore
            for (const side of [-1, 1]) {
              const [[u0, w0], [u1, w1]] = side < 0 ? [[-far, back], [-near, front]] : [[near, front], [far, back]]; // prettier-ignore
              faces.face([[u0, y - SLAB, w0], [u1, y - SLAB, w1], [u0, y, w0], [u1, y, w1]]); // prettier-ignore
            }
          }
        }
        faces.colour = stone;
        // its sides, where no wall hides them: up to every tread
        const under = i => (thick === null ? base : Math.max(foot, foot + riser * i - thick)); // its underside where the tread `i` begins
        for (const side of [-1, 1].filter(each => !sides.includes(each)))
          for (let i = 0; i < steps; i++) {
            const y = foot + riser * (i + 1) - SLAB,
              [near, far] = [under(i), under(i + 1)],
              [a, b] = side < 0 ? [-begins[i + 1], -begins[i]] : [-begins[i], -begins[i + 1]],
              [ua, ub] = [a, b].map(w => side * halfAt(-w));
            faces.face([[ua, side < 0 ? far : near, a], [ub, side < 0 ? near : far, b], [ua, y, a], [ub, y, b]]); // prettier-ignore
          }
        // its back, where its top stands over what lies behind it
        faces.face([[halfAt(run), under(steps), -run], [-halfAt(run), under(steps), -run], [halfAt(run), top, -run], [-halfAt(run), top, -run]]); // prettier-ignore
        if (thick !== null) {
          faces.shade = 0.6;
          for (let i = 0; i < steps; i++) {
            const [near, far] = [halfAt(begins[i]), halfAt(begins[i + 1])];
            faces.face([[-far, under(i + 1), -begins[i + 1]], [far, under(i + 1), -begins[i + 1]], [-near, under(i), -begins[i]], [near, under(i), -begins[i]]]); // prettier-ignore
          }
          faces.shade = 1;
        }
      }
      const beam = side => {
        const { width, rise, cap } = cheeks,
          lift = rise - (cap?.high ?? 0);
        const left = along => sideAt(side, side < 0 ? -width : 0, along),
          right = along => left(along) + width;
        for (let i = 0; i + 1 < line.length; i++) {
          const [[a0, h0], [a1, h1]] = [line[i], line[i + 1]];
          faces.face([[left(a1), base, -a1], [left(a0), base, -a0], [left(a1), h1 + lift, -a1], [left(a0), h0 + lift, -a0]]); // prettier-ignore
          faces.face([[right(a0), base, -a0], [right(a1), base, -a1], [right(a0), h0 + lift, -a0], [right(a1), h1 + lift, -a1]]); // prettier-ignore
          if (!cap) faces.face([[left(a0), h0 + lift, -a0], [right(a0), h0 + lift, -a0], [left(a1), h1 + lift, -a1], [right(a1), h1 + lift, -a1]]); // prettier-ignore
        }
        faces.panel(left(0), base, right(0), foot + riser + lift, 0);
        faces.face([[right(run), base, -run], [left(run), base, -run], [right(run), top + lift, -run], [left(run), top + lift, -run]]); // prettier-ignore
        if (!cap) return;
        for (let i = 0; i + 1 < line.length; i++) {
          const starts = line[i][0];
          buildStoneCap(
            faces,
            {
              width,
              starts,
              length: line[i + 1][0] - starts,
              open: [i === 0, i === line.length - 2],
              at(end, depth, down) {
                const [along, y] = line[i + end];
                return [right(along) - depth, y + rise - down, -along];
              },
            },
            cap,
          );
        }
      };
      const seed = faces.seed;
      for (const side of sides) {
        faces.use(SURFACE[cheeks.surface ?? surface], paint(faces, cheeks.colour ?? colour), wear, seed);
        beam(side);
      }
      faces.seed = seed;
      if (!rail) return;
      faces.use(SURFACE[metal], paint(faces, shade), 0.25);
      for (const share of rails) {
        // Return the hand grip into its end posts. The ends are buried in the first and last treads.
        const point = (along, y) => [railAt(share, along), y, -along],
          base = along => point(along, levelOf(along) - 0.015),
          grip = [inset, ...line.map(([along]) => along).filter(along => along > inset && along < last), last],
          tube = [base(inset), ...grip.map(along => point(along, lineAt(along) + high)), base(last)];
        layTube(faces, roundLine(tube, 0.09, 0.85), bar / 2, { sides: 5, closed: false });
        for (let k = 1; k <= bars; k++) {
          const lift = high * (1 - k / (bars + 1));
          layTube(
            faces,
            grip.map(along => point(along, lineAt(along) + lift)),
            bar * 0.3,
            { sides: 5, closed: false },
          );
        }
        const count = Math.ceil((last - inset) / every);
        for (let i = 1; i < count; i++) {
          const along = inset + ((last - inset) * i) / count;
          faces.bar(base(along), point(along, lineAt(along) + high), bar * 0.4);
        }
      }
    },
  };
}

/**
 * Find the landings where three or more stair runs meet. A path at the same height opens onto the landing too.
 * Only a surveyed point shared by the lines joins them. A crossing above or below the steps has no effect.
 *
 * @param {{ line: number[][] }[]} stairs Graded lines of `[x, y, z]` points, metres.
 * @param {{ line: number[][] }[]} [paths=[]] Paths on foot, likewise.
 * @returns {Map<string, number[][]>} Pass this as `junctions` to {@link flightsAlong} for each stair. Each junction has the nearest points on paths leading to it.
 */
export function stairJunctions(stairs, paths = []) {
  const arms = new Map(),
    junctions = new Map();
  for (const { line } of stairs)
    line.forEach((point, index) => {
      const key = point.join(','),
        count = (arms.get(key) ?? 0) + (index && index < line.length - 1 ? 2 : 1);
      arms.set(key, count);
      if (count >= 3) junctions.set(key, []);
    });
  for (const { line } of paths)
    line.forEach((point, index) => {
      const walks = junctions.get(point.join(','));
      if (!walks) return;
      for (const neighbour of [line[index - 1], line[index + 1]]) if (neighbour) walks.push([neighbour[0], neighbour[2]]);
    });
  return junctions;
}

// A survey may follow each paving joint around a turn. Keep only bends with room on both arms for a landing and a run of treads.
function stairLine(line, landing, tread, junctions) {
  const points = [...line],
    distance = ([x, , z], [u, , v]) => Math.hypot(u - x, v - z);
  for (let i = 1; i < points.length - 1; ) {
    const [a, b, c] = points.slice(i - 1, i + 2),
      before = distance(a, b),
      after = distance(b, c),
      direct = distance(a, c),
      // twice the area divided by the long side gives the deviation from a straight flight
      off = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / (direct || 1),
      shortBefore = i === 1 ? landing / 2 : landing,
      shortAfter = i === points.length - 2 ? landing / 2 : landing;
    if (
      (off < 0.15 && direct >= Math.max(before, after) && !junctions?.has(b.join(','))) ||
      Math.min(before - shortBefore, after - shortAfter) < tread * 2
    ) {
      points.splice(i, 1);
      i = Math.max(1, i - 1);
    } else i++;
  }
  return points;
}

/**
 * The flights of a way that climbs: each straight piece of it becomes one, with as many steps as its climb takes and what ground is left over as landings.
 *
 * @param {number[][]} line `[x, y, z]` points (`gradeWays`, or a line over the land).
 * @param {object} o What each flight has besides (`width`, `surface`, `cheeks`, `rail` ...), and
 * @param {number} [o.riser=0.16] How high a step is, about. @param {number} [o.tread=0.32] How deep, where there is ground enough.
 * @param {number} [o.landing=0] Width in metres set aside at a turn, including its cheeks. `landingSlabs` fills the space between runs.
 * @param {Map<string, number[][]>} [o.junctions] Shared landings from {@link stairJunctions}. Keep even a straight junction and stop each run at its edge.
 * @param {number} [o.together=12] How many steps follow one another at the most before a landing.
 * @returns {OutdoorFlight[]} None for a piece that climbs less than half a step.
 */
export function flightsAlong(line, { riser = RISER, tread = TREAD, together = 12, landing = 0, junctions, ...rest }) {
  const flights = [];
  if (landing) line = stairLine(line, landing, tread, junctions);
  for (let i = 0; i + 1 < line.length; i++) {
    const [[x0, y0, z0], [x1, y1, z1]] = [line[i], line[i + 1]],
      length = Math.hypot(x1 - x0, z1 - z0),
      walksFrom = junctions?.get(line[i].join(',')),
      walksTo = junctions?.get(line[i + 1].join(',')),
      start = i || walksFrom ? landing / 2 : 0,
      finish = i + 2 < line.length || walksTo ? landing / 2 : 0,
      run = length - start - finish,
      climb = Math.abs(y1 - y0);
    if (climb < riser / 2 || run < 1e-3) continue;
    const steps = Math.max(1, Math.round(climb / riser)),
      left = run - steps * tread,
      many = Math.ceil(steps / together) - 1,
      landings =
        left > 0.4 * many
          ? Array.from({ length: many }, (_, k) => ({ after: Math.round((steps * (k + 1)) / (many + 1)), long: left / many }))
          : [];
    const at = d => [x0 + ((x1 - x0) * d) / length, z0 + ((z1 - z0) * d) / length];
    flights.push({
      ...rest,
      from: start ? at(start) : [x0, z0],
      to: finish ? at(length - finish) : [x1, z1],
      y0,
      y1,
      steps,
      landings,
      ...(walksFrom && { walksFrom }),
      ...(walksTo && { walksTo }),
      ...(start && { turnFrom: [x0, z0] }),
      ...(finish && { turnTo: [x1, z1] }),
    });
  }
  return flights;
}

/**
 * A flight whose steps are bent round a middle, before a round porch or a half-round court: so many narrow flights beside each other, each spreading outwards.
 *
 * @param {object} o What a flight has (`steps`, `y0`, `y1`, `surface`, `landings` ...; `rail.at` counts across the whole, 0 and 1 being its two ends), and
 * @param {number[]} o.round `[x, z]`, the middle its steps are bent round.
 * @param {number[]} o.from A point of its middle line at one end, `to` another on the same ray from `round`: it climbs outwards or inwards.
 * @param {number[]} o.to
 * @param {number} o.spread Radians it takes of the round.
 * @param {number} [o.bend=0.14] Radians one straight edge of a step takes, about.
 * @param {object} [o.rail] As a flight has it; none unless told.
 * @param {object} [o.cheeks] As a flight has them, at the two ends of the whole alone; none unless told.
 * @param {number} [o.width] Not read: `spread` says how broad it is.
 * @returns {OutdoorFlight[]}
 */
export function flightsRound({ round: [x, z], from, to, spread, bend, rail = null, cheeks = null, width: _, ...rest }) {
  const middle = Math.atan2(from[1] - z, from[0] - x),
    radii = [from, to].map(([px, pz]) => Math.hypot(px - x, pz - z)),
    many = Math.max(1, Math.round(spread / (bend ?? Math.min(0.14, 2 * Math.acos(1 - OFF / Math.max(...radii)))))),
    each = spread / many,
    mirrored = radii[1] < radii[0] !== (rest.y1 ?? 0) >= (rest.y0 ?? 0) ? 1 : -1, // whether the left of who climbs is where the angle begins
    [width, widthTo] = radii.map(radius => 2 * radius * Math.tan(each / 2)),
    ends = rail ? (rail.at ?? [0, 1]).map(share => (mirrored < 0 ? 1 - share : share) * many) : [];
  return Array.from({ length: many }, (_none, i) => {
    const angle = middle - spread / 2 + each * (i + 0.5),
      own = ends.filter(at => (at >= i && at < i + 1) || (at === many && i === many - 1)).map(at => (mirrored < 0 ? 1 - (at - i) : at - i)),
      sides = [i === 0 && -mirrored, i === many - 1 && mirrored].filter(side => side && (cheeks?.sides ?? [-1, 1]).includes(side));
    return {
      ...rest,
      ...{ width, widthTo, from: [x + Math.cos(angle) * radii[0], z + Math.sin(angle) * radii[0]] },
      to: [x + Math.cos(angle) * radii[1], z + Math.sin(angle) * radii[1]],
      rail: own.length ? { ...rail, at: own } : null,
      cheeks: cheeks && sides.length ? { ...cheeks, sides } : null,
    };
  });
}

const MOVED = 0.25, // metres from one try to the next
  LOOKS = 0.4; // and between two places looked at on a flight

/**
 * Flights moved, each whole and as little as it takes, off what no steps may lie on: a carriageway, a pool.
 * The foot includes the lip of the first tread, even when the flight runs downhill.
 *
 * @param {OutdoorFlight[]} flights
 * @param {(x: number, z: number) => boolean} isTaken Whether a place is such a one (`coveredBy`, road-surface.js).
 * @param {object} [o]
 * @param {number} [o.most=5] How far one may be moved along its run, metres; to a side it is half as far.
 * @param {boolean} [o.trim=false] If it cannot be moved, take at most `most` metres off each end, shortening landings first. Preserve every riser.
 * @returns {OutdoorFlight[]} The same rows for those that lie free already; one that finds no place is left out.
 */
export function flightsBeside(flights, isTaken, { most = 5, trim = false } = {}) {
  const tries = [];
  for (let along = -most; along <= most; along += MOVED)
    for (let aside = -most / 2; aside <= most / 2; aside += MOVED) tries.push([along, aside]);
  const costOf = ([along, aside]) => Math.abs(along) + 1.5 * Math.abs(aside);
  tries.sort((a, b) => costOf(a) - costOf(b));
  return flights.flatMap(flight => fitFlight(flight, tries));

  function fitFlight(flight, shifts) {
    const { from, to, width, widthTo = width, cheeks } = flight,
      long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
      [dx, dz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
      half = Math.max(width, widthTo) / 2 + (cheeks?.width ?? 0),
      climbs = (flight.y1 ?? 0) >= (flight.y0 ?? 0),
      rows = Math.max(1, Math.ceil(long / LOOKS)),
      wide = Math.max(1, Math.ceil((2 * half) / LOOKS)),
      clearAcross = (u, aside) => {
        for (let k = 0; k <= wide; k++) {
          const v = aside + half * ((2 * k) / wide - 1);
          if (isTaken(from[0] + dx * u - dz * v, from[1] + dz * u + dx * v)) return false;
        }
        return true;
      },
      clearRun = (along, aside, start = 0, finish = rows) => {
        for (let i = start; i <= finish; i++) if (!clearAcross(along + (long * i) / rows, aside)) return false;
        return true;
      },
      lip = climbs ? -NOSE : long + NOSE,
      fit = (along, aside) => {
        if (!clearRun(along, aside)) return null;
        if (clearAcross(along + lip, aside)) return [along, aside];
        // Only the lip crosses the kerb. Try its own depth before moving the whole flight another quarter metre.
        const back = along + (climbs ? NOSE : -NOSE);
        return Math.abs(back) <= most && clearRun(back, aside) && clearAcross(back + lip, aside) ? [back, aside] : null;
      };
    let found = fit(0, 0);
    if (found && !found[0] && !found[1]) return [flight];
    if (!shifts) return [];
    // Sliding an entire branch off a kerb pushes its rails into the landing. Keep the landing end fixed and check the new angle.
    if (trim && (flight.walksFrom || flight.walksTo)) {
      if (!flight.walksFrom || !flight.walksTo) {
        const start = !flight.walksFrom,
          key = start ? 'from' : 'to',
          [x, z] = flight[key];
        for (const [along, aside] of shifts) {
          if (!clearAcross((start ? 0 : long) + along, aside)) continue;
          const left = Math.hypot(long + (start ? -along : along), aside);
          if (left < flight.steps * 0.26) continue;
          const adjusted = { ...flight, [key]: [x + dx * along - dz * aside, z + dz * along + dx * aside] };
          const result = fitFlight(adjusted, null);
          if (result.length) return result;
        }
      }
      found = null;
    } else for (let i = 0; !found && i < shifts.length; i++) found = fit(...shifts[i]);
    if (!found) {
      if (!trim) return [];
      // Trimming moves the lip to the new downhill end. Leave room for it there too.
      const clearEdge = (i, downhill) => {
        const u = (long * i) / rows;
        return clearAcross(u, 0) && (!downhill || clearAcross(u + (climbs ? -NOSE : NOSE), 0));
      };
      let start = 0,
        finish = rows;
      while (start < rows && !clearEdge(start, climbs)) start++;
      while (finish > start && !clearEdge(finish, !climbs)) finish--;
      const left = (long * start) / rows,
        right = (long * (rows - finish)) / rows,
        run = long - left - right;
      if (Math.max(left, right) > most || !clearRun(0, 0, start, finish)) return [];
      const { steps, landings = [] } = flight,
        level = landings.reduce((sum, row) => sum + row.long, 0),
        tread = Math.min(TREAD, (long - level) / steps, run / steps),
        spare = run - steps * tread;
      if (run < steps * 0.26 || (landings.length && (level <= 0 || spare < landings.length * 0.6))) return [];
      return [
        {
          ...flight,
          from: [from[0] + dx * left, from[1] + dz * left],
          to: [to[0] - dx * right, to[1] - dz * right],
          landings: landings.map(row => ({ ...row, long: (row.long * spare) / level })),
        },
      ];
    }
    const [along, aside] = found,
      moved = ([x, z]) => [x + dx * along - dz * aside, z + dz * along + dx * aside];
    return [{ ...flight, from: moved(from), to: moved(to) }];
  }
}
