/**
 * The stones along the edges of a ground's areas: a kerb, the rim of a bed or a pool, the wall that holds a terrace, or the bare step where two
 * levels meet. All are one thing: a beam that follows both sides, as high as the higher of them and what it is told to stand over it. `layGround`
 * (laid-ground.js) says what lies on either side; here is where each beam runs, and its faces. Worker-safe.
 *
 * @level matter
 * @module
 */
import { paint } from '../builder/stuff.js';
import { COPING, SURFACE, wallFrame } from '../builder/city-surface.js';

/** Metres under which a rim is walked over, and a step between two areas left open. */
export const STANDS = 0.02;

const OUTWARD = 0.05, // metres past an edge at which is asked what lies there
  NEAR_CORNER = 0.4, // metres from a corner within which a hair's breadth past it is asked instead: so far inside a sharp one may be outside again
  SAG = 0.03, // metres a beam may lie off the ground it follows, and how short it is cut for that
  SHORTEST = 0.5,
  HAIR = 0.004,
  ASKED = 0.25, // metres along an edge between two such questions: the corner of a slab may meet it for no longer
  HALVED = 5, // times the place where the answer changes is halved in on
  STRETCH = 2, // metres of an edge laid at once
  FOOT = 0.2; // metres a kerb or a wall goes down into the ground

/**
 * @typedef {object} Beam A straight piece of an edge, as {@link beamsAlong} gives it.
 * @property {number[]} from `[x, z]`, where it begins; the area lies to its left. @property {number[]} to Where it ends.
 * @property {number} length Metres. @property {number} width How broad it is, into the area; 0 for a bare step.
 * @property {number[]} low How low it goes at both ends, metres. @property {number[]} top How high it stands there.
 * @property {number[]} inset How far its inner side is drawn in at both ends, so that two meet at a corner on one line.
 * @property {boolean[]} open Whether nothing goes on at each of its ends, so that one sees the end itself.
 * @property {number} span Length of the whole side, before splits at changes of height or neighbour.
 * @property {number} starts How far along its edge it begins, metres. @property {*} there What lies beside it.
 */

/**
 * @typedef {object} StoneCap
 * @property {number} high Thickness in metres, included in the wall height.
 * @property {number} [out=0.03] Projection on each side, metres.
 * @property {number} [long=1.2] Joint spacing along the wall, metres.
 * @property {number} [colour=0xbdbdbb] sRGB.
 * @property {number} [wear=0.35]
 */

/**
 * Form a granite course on a beam. Continue the joints across mitres, landings and changes of slope.
 * @param {import('../builder/city-surface.js').CityFaces} faces In the wall's frame.
 * @param {object} run
 * @param {number} run.width Breadth before the overhang, metres.
 * @param {number} run.length Length along the wall, metres.
 * @param {number} [run.starts=0] Distance from the start of this course, so a change of slope keeps its joints.
 * @param {boolean[]} [run.open] Which ends are exposed.
 * @param {(end:number, inset:number, down:number) => number[]} run.at Local point at end 0 or 1, metres in from the outer face and down from the top. Looking at the outer face, end 0 is on the left. Continue the mitre for negative insets.
 * @param {StoneCap} cap
 */
export function buildStoneCap(faces, { width, length, starts = 0, open = [true, true], at }, cap) {
  const { high, out = 0.03, long = 1.2, colour = 0xbdbdbb, wear = 0.35 } = cap,
    lip = Math.min(0.009, high / 3, width / 4),
    // From the outside up and across, then back under the lip.
    section = [[-out, high], [-out, lip], [lip - out, 0], [width + out - lip, 0], [width + out, lip], [width + out, high]], // prettier-ignore
    row = section.map(([depth, down]) => [at(0, depth, down), at(1, depth, down)]),
    u = starts / long,
    v = (starts + length) / long;
  faces.use(SURFACE.granite, paint(faces, colour), wear, COPING);
  for (const [i, pair] of row.entries()) {
    const j = (i + 1) % row.length,
      across = k => section[k][0] + (k < 3 ? -1 : 1) * section[k][1];
    faces.face([...pair, ...row[j]], [[u, across(i)], [v, across(i)], [u, across(j)], [v, across(j)]]); // prettier-ignore
  }
  for (const end of [0, 1]) {
    if (!open[end]) continue;
    for (const order of [
      [0, 5, 1, 4],
      [1, 4, 2, 3],
    ]) {
      const indices = end ? order : [order[1], order[0], order[3], order[2]];
      faces.face(
        indices.map(i => row[i][end]),
        indices.map(i => [0.5 + section[i][0] / long, section[i][1]]),
      );
    }
  }
}

/**
 * Seat the last stone of a landing wall on a stair cheek of the same section. At the foot the cheek already stands
 * one riser above the approach. A sloping bank may instead carry the wall higher than the cheek.
 * @param {Beam[]} beams
 * @param {number[][]} line
 * @param {{ width: number, rise: number, cap: { long?: number } }} edge
 * @param {object[]} stairs
 * @param {object[]} flights
 */
export function joinCoping(beams, line, edge, stairs, flights) {
  const reach = edge.cap.long ?? 1.2,
    joints = [];
  for (const [i, { cheeks }] of flights.entries()) {
    if (!cheeks?.cap || cheeks.width !== edge.width || cheeks.rise !== edge.rise) continue;
    for (const { outline, topAt } of stairs[i].walls)
      for (const [x, z] of outline) {
        // The landing must share the corner, to the precision of a surveyed outline.
        if (line.some(([u, v]) => Math.hypot(x - u, z - v) < 0.002)) joints.push({ x, z, y: topAt(x, z) });
      }
  }
  if (!joints.length) return;
  for (const { from, to, top } of beams) {
    for (const [k, [u, v]] of [from, to].entries()) {
      // On a short landing each end belongs to its nearer flight.
      let nearest = reach,
        height = top[k];
      for (const { x, z, y } of joints) {
        const away = Math.hypot(u - x, v - z);
        if (away >= nearest) continue;
        nearest = away;
        height = y;
      }
      top[k] += (height - top[k]) * (1 - nearest / reach);
    }
  }
}

/**
 * Where along a line what lies beside it changes.
 *
 * @param {number} long Metres.
 * @param {(along: number) => *} ask What lies beside it there.
 * @returns {{ from: number, to: number, there: * }[]}
 */
export function stretchesOf(long, ask) {
  const count = Math.max(1, Math.ceil(long / ASKED)),
    runs = [];
  let was = null,
    wasAt = 0;
  for (let i = 0; i < count; i++) {
    const along = (long * (i + 0.5)) / count,
      there = ask(along);
    if (!runs.length) runs.push({ from: 0, to: long, there });
    else if (there !== was) {
      let [low, high] = [wasAt, along];
      for (let k = 0; k < HALVED; k++) {
        const middle = (low + high) / 2;
        if (ask(middle) === was) low = middle;
        else high = middle;
      }
      runs.at(-1).to = high;
      runs.push({ from: high, to: long, there });
    }
    was = there;
    wasAt = along;
  }
  return runs;
}

function evenly(from, to) {
  const count = Math.max(1, Math.round((to - from) / STRETCH));
  return Array.from({ length: count + 1 }, (_, n) => from + ((to - from) * n) / count);
}

// where between two places a beam laid straight would lie off what it follows: land falls crookedly within a square of its own
function sagsIn(from, to, topAt) {
  if (to - from < SHORTEST) return [];
  const middle = (from + to) / 2,
    off = topAt(middle) - (topAt(from) + topAt(to)) / 2;
  return Math.abs(off) < SAG ? [] : [...sagsIn(from, middle, topAt), middle, ...sagsIn(middle, to, topAt)];
}

/**
 * The beams along one line of an area, which lies to its left.
 *
 * @param {object} o
 * @param {number[][]} o.line `[x, z]` points. @param {boolean} o.closed Whether its last point goes on to the first.
 * @param {number} o.width How broad the beam is, into the area.
 * @param {(x: number, z: number) => *} o.beyond What lies at a place outside, or null where nothing is to be laid; asked just past the edge.
 * @param {(x: number, z: number) => boolean} [o.blocked] Whether a solid obstacle occupies the outer edge, even around a corner.
 * @param {(there: *, x: number, z: number, inX: number, inZ: number) => number[]} o.levels `[low, top]` of the beam at a place of the edge, beside what lies there; `inX`, `inZ` is its other side.
 * @param {(from: number[], to: number[]) => number[]} [o.bends] Where the land under a straight line changes its slope, metres along it: a beam that ended elsewhere would leave the land
 *   standing over it between its two ends.
 * @param {number} [o.first=0] The piece of the line, from one point to the next, from which on beams are wanted, and @param {number} [o.end] that before which they end: a long line is
 *   worked out a part at a time, and its parts together are the whole.
 * @returns {Beam[]}
 */
export function beamsAlong({ line, closed, width, beyond, blocked, levels, bends, first = 0, end = Infinity }) {
  const beams = [],
    many = closed ? line.length : line.length - 1,
    wayOf = i => {
      const [a, b] = [line[(i + line.length) % line.length], line[(i + 1) % line.length]];
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    },
    // over 0 at a corner that bulges out of the area
    insetAt = i => {
      if (!closed && (i <= 0 || i >= line.length - 1)) return 0;
      const turn = wayOf(i - 1) - wayOf(i);
      return width * Math.max(-3, Math.min(3, Math.tan(Math.atan2(Math.sin(turn), Math.cos(turn)) / 2)));
    };
  // the pieces right before and after a part are laid too, to see whether it goes on there
  const last = Math.min(end, many),
    isPart = first > 0 || last < many,
    since = isPart && (closed || first > 0) ? first - 1 : first,
    until = isPart && (closed || last < many) ? last + 1 : last;
  let [own, past] = [0, Infinity];
  for (let n = since; n < until; n++) {
    if (n === first) own = beams.length;
    if (n === last) past = beams.length;
    const i = (n + many) % many,
      [a, b] = [line[i], line[(i + 1) % line.length]],
      { frame, length } = wallFrame(a, b, 0);
    if (length < 1e-3) continue;
    const at = (along, out) => [a[0] + frame.ax * along + frame.nx * out, a[1] + frame.az * along + frame.nz * out],
      ends = [insetAt(i), insetAt(i + 1)].map(inset => Math.min(inset, length * 0.49));
    const turns = bends?.(a, b) ?? [],
      beside = along => {
        const outer = at(along, OUTWARD);
        // A tighter probe can find the right neighbour round a corner, but must never step past a wall.
        if (blocked?.(...outer)) return null;
        return (
          beyond(...outer, ...at(along, -OUTWARD)) ??
          (Math.min(along, length - along) < NEAR_CORNER ? beyond(...at(along, HAIR), ...at(along, -HAIR)) : null)
        );
      };
    for (const { from, to, there } of stretchesOf(length, beside)) {
      if (there === null || to - from < 0.01) continue;
      const topAt = along => levels(there, ...at(along, 0), ...at(along, -width))[1],
        stops = (turns.length ? [from, ...turns.filter(u => u > from + 0.05 && u < to - 0.05), to] : evenly(from, to)).flatMap(
          (stop, k, all) => (k ? [...sagsIn(all[k - 1], stop, topAt), stop] : [stop]),
        );
      for (let k = 0; k + 1 < stops.length; k++) {
        const [u0, u1] = [stops[k], stops[k + 1]],
          [p0, p1] = [at(u0, 0), at(u1, 0)],
          [[low0, top0], [low1, top1]] = [u0, u1].map(u => levels(there, ...at(u, 0), ...at(u, -width)));
        beams.push({
          ...{ from: p0, to: p1, length: u1 - u0, width, there },
          ...{ low: [low0 - FOOT, low1 - FOOT], top: [top0, top1] },
          inset: [u0 === 0 ? ends[0] : 0, u1 === length ? ends[1] : 0],
          open: [true, true],
          starts: u0,
          span: length,
        });
        meet(beams.at(-2), beams.at(-1));
      }
    }
  }
  if (isPart) return beams.slice(own, past);
  if (closed && beams.length > 1) meet(beams.at(-1), beams[0]);
  return beams;
}

// Where one beam goes on from another as high, no end is seen of either.
function meet(before, next) {
  if (
    !before ||
    Math.hypot(before.to[0] - next.from[0], before.to[1] - next.from[1]) > HAIR ||
    Math.abs(before.top[1] - next.top[0]) > HAIR
  )
    return;
  before.open[1] = next.open[0] = false;
}

/**
 * The ground a beam stands on.
 *
 * @param {Beam} beam
 * @returns {number[][]}
 */
export function beamOutline(beam) {
  const { from, to, width, inset, length } = beam,
    { frame } = wallFrame(from, to, 0),
    at = (u, out) => [from[0] + frame.ax * u + frame.nx * out, from[1] + frame.az * u + frame.nz * out];
  return [at(0, 0), at(length, 0), at(length - inset[1], -width), at(inset[0], -width)];
}

/**
 * Adds a beam's faces.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What they are added to, its stuff set.
 * @param {Beam} beam
 * @param {number} [nose=0] How far the exposed upper edge is rounded off, metres.
 * @param {boolean} [inside=false] Round the lip facing into the area, as on a road below its pavement.
 * @param {StoneCap} [cap] A separate course within the top of the beam, with its own eased edges.
 */
export function buildBeam(faces, beam, nose = 0, inside = false, cap) {
  const { from, to, length, width, low, inset, starts, open } = beam,
    top = cap ? beam.top.map(y => y - cap.high) : beam.top,
    { frame } = wallFrame(from, to, 0),
    coping = faces.surface === SURFACE.granite && faces.seed === COPING,
    // The four corners alternate ends. Follow the mitre even on a rounded lip, keeping the same fraction at both sides of a cut.
    stoneAt = (u, end) => (coping ? (starts + end * length) / beam.span : u + starts);
  faces.place(frame, faces.view);
  const add = (corners, first = 0) => {
    const flat = Math.abs(corners[0][1] - corners[2][1]) < 0.02;
    faces.face(
      corners,
      corners.map(([u, v, out], i) => [stoneAt(u, (first + i) % 2), flat ? out : v]),
    );
  };
  const round = cap ? 0 : Math.min(nose, width / 2),
    bent = round * (1 - Math.SQRT1_2),
    outer = inside ? 0 : round,
    inner = inside ? round : 0;
  add([[0, low[0], 0], [length, low[1], 0], [0, top[0] - outer, 0], [length, top[1] - outer, 0]]); // prettier-ignore
  if (!width) return;
  // Follow the mitre at each end all the way round the lip, including on a tight bend.
  const point = (end, depth, down) => {
    const drawn = (inset[end] * depth) / width;
    return [end ? length - drawn : drawn, top[end] - down, -depth];
  };
  if (round) {
    const rows = [
      [0, round, 0, 1],
      [bent, bent, 1, 1],
      [round, 0, 1, 0],
    ]; // `[in, down, how far it looks up, out]` // prettier-ignore
    const first = inside ? 1 : 0,
      sign = inside ? -1 : 1;
    for (let k = 0; k < 2; k++) {
      const [[in0, down0, up0, out0], [in1, down1, up1, out1]] = [rows[k], rows[k + 1]],
        a = inside ? width - in0 : in0,
        b = inside ? width - in1 : in1,
        corners = [point(first, a, down0), point(1 - first, a, down0), point(first, b, down1), point(1 - first, b, down1)],
        n0 = [0, up0, sign * out0],
        n1 = [0, up1, sign * out1];
      faces.face(
        corners,
        corners.map(([u, v, out], i) => [stoneAt(u, (first + i) % 2), v - sign * out]),
        [n0, n0, n1, n1],
      );
    }
  }
  add([[length - inset[1], low[1], -width], [inset[0], low[0], -width], point(1,width,inner), point(0,width,inner)], 1); // prettier-ignore
  if (!cap) add([point(0, outer, 0), point(1, outer, 0), point(0, width - inner, 0), point(1, width - inner, 0)]);
  // Close only exposed ends. Their upper outline follows the same two facets as the worn lip.
  for (let end = 0; end < 2; end++) {
    if (!open?.[end]) continue;
    const at = (depth, y) => {
      const drawn = (inset[end] * depth) / width;
      return [end ? length - drawn : drawn, y, -depth];
    };
    const close = (outer, inner, down0, down1) => {
      const a = at(outer, low[end]),
        b = at(inner, low[end]),
        c = at(outer, top[end] - down0),
        d = at(inner, top[end] - down1);
      const corners = end ? [a, b, c, d] : [b, a, d, c];
      faces.face(
        corners,
        corners.map(([, y, out]) => [end ? -out : width + out, y]),
      );
    };
    if (outer) {
      close(0, bent, round, bent);
      close(bent, round, bent, 0);
    }
    close(outer, width - inner, 0, 0);
    if (inner) {
      close(width - round, width - bent, 0, bent);
      close(width - bent, width, bent, round);
    }
  }
  if (cap) buildStoneCap(faces, { width, length, starts, open, at: (end, depth, down) => point(end, depth, down - cap.high) }, cap);
}

/**
 * Adds the bare face of a step between two levels, seen from the lower.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, its stuff set.
 * @param {Beam} beam One of no width.
 * @param {boolean} isInner Whether the area is the lower side.
 */
export function buildStep(faces, beam, isInner) {
  const { from, to, length, low, top, starts } = beam;
  faces.place(wallFrame(from, to, 0).frame, faces.view);
  const corners = [[0, low[0], 0], [length, low[1], 0], [0, top[0], 0], [length, top[1], 0]], // prettier-ignore
    seen = isInner ? [corners[1], corners[0], corners[3], corners[2]] : corners;
  faces.face(
    seen,
    seen.map(([u, v]) => [u + starts, v]),
  );
}
