/**
 * Ways something moves along, sampled by distance (roads through their points, smooth closed courses, passages between two
 * places), the point and heading at so many metres along one, places by turns on either side of a line, and a line read as a graph. Pure arithmetic in metres on the ground plane, [x, z].
 *
 * ```js
 * const road = wayThrough([[0, 0], [40, 5], [90, -10]]);
 * const strip = stripBeside([[0, 0], [40, 5], [90, -10]], 3); // the ground along its right side
 * const line = [[0, 0], [2, 1], [4, 1]];
 * const border = stripBeside(line, 1.5, { from: 1, smooth: true }); // half a metre of flowers
 * ```
 *
 * @level matter
 * @need a point so many metres along a road, and which way the road goes there
 * @module
 */
import { lerp } from '../numbers/scalar.js';

// ════════════════════════════════════════════════════════════════════════
//  A way something moves along, sampled by distance so that it can be found on it by the metres it has gone: a road through its
//  points as they are (wayThrough), or a boat's way over the water as a smooth line through points (Catmull-Rom). A course closes on
//  itself and is sailed round and round; a passage runs from its first point to its last, with a point before and after it that
//  only bend its ends (so she leaves and arrives heading the right way).
// ════════════════════════════════════════════════════════════════════════
const SAMPLES = 240; // points along a way

const catmull = (a, b, c, d, t) =>
  0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
// The point t (0 to 1) of the span from p1 to p2.
const spanPoint = (p0, p1, p2, p3, t) => [catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)];

// Samples of a way, with the metres gone at each: { pts: [[x, z]...], at, length, closed }.
function sampled(pts, closed) {
  const n = pts.length,
    at = [0];
  for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  if (closed) at.push(at[n - 1] + Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]));
  return { pts, at, length: at[closed ? n : n - 1], closed };
}
/**
 * A way through the given points as they lie, from the first to the last.
 * @param {number[][]} pts - [x, z] points, metres.
 * @returns {{ pts: number[][], at: number[], length: number, closed: boolean }} The way: its points, the metres gone at each,
 *   its length.
 */
const wayThrough = pts => sampled(pts, false);
/**
 * A closed course, a smooth uniform Catmull-Rom loop through the given points, sailed round and round.
 * @param {number[][]} points - [x, z] points, metres, in order round the loop.
 * @returns {{ pts: number[][], at: number[], length: number, closed: boolean }} The course, sampled at 240 points.
 */
function course(points) {
  const n = points.length,
    pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / SAMPLES) * n,
      k = Math.floor(f),
      p = o => points[(k + o + n) % n];
    pts.push(spanPoint(p(-1), p(0), p(1), p(2), f - k));
  }
  return sampled(pts, true);
}
/**
 * A passage from points[0] to the last of them, a smooth uniform Catmull-Rom line; `before` and `after` only bend its ends
 * toward where she comes from and goes on to (so she leaves and arrives heading the right way).
 * @param {number[]} before - [x, z].
 * @param {number[][]} points - [x, z] points, at least two.
 * @param {number[]} after - [x, z].
 * @returns {{ pts: number[][], at: number[], length: number, closed: boolean }} The passage, sampled at 240 points.
 */
function passage(before, points, after) {
  const all = [before, ...points, after],
    spans = points.length - 1,
    pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / (SAMPLES - 1)) * spans,
      k = Math.min(spans - 1, Math.floor(f));
    pts.push(spanPoint(all[k], all[k + 1], all[k + 2], all[k + 3], f - k));
  }
  return sampled(pts, false);
}
/**
 * The point of a way `distance` metres along it and the way it heads there, with the sample it lies after and how far on from it. A
 * closed course wraps round; an open way holds at its ends.
 * @param {{ pts: number[][], at: number[], length: number, closed: boolean }} way - The way.
 * @param {number} distance - Metres along it.
 * @param {object} out - Where to write `{ x, z, dx, dz, i, t }` (dx, dz not normalised).
 * @returns {object} out.
 */
function along(way, distance, out) {
  const n = way.pts.length;
  distance = way.closed ? ((distance % way.length) + way.length) % way.length : Math.min(Math.max(distance, 0), way.length);
  let before = 0,
    after = way.closed ? n : n - 1;
  while (after - before > 1) {
    const mid = (before + after) >> 1;
    if (way.at[mid] <= distance) before = mid;
    else after = mid;
  }
  const a = way.pts[before],
    b = way.pts[(before + 1) % n],
    t = (distance - way.at[before]) / (way.at[before + 1] - way.at[before] || 1);
  out.x = lerp(a[0], b[0], t);
  out.z = lerp(a[1], b[1], t);
  out.dx = b[0] - a[0];
  out.dz = b[1] - a[1];
  out.i = before;
  out.t = t;
  return out;
}
/**
 * How far along a way lies its sample nearest (x, z).
 * @param {{ pts: number[][], at: number[] }} way - The way.
 * @param {number} x - Metres.
 * @param {number} z - Metres.
 * @returns {number} Metres along it.
 */
function nearestOn(way, x, z) {
  let best = 0,
    least = Infinity;
  for (let i = 0; i < way.pts.length; i++) {
    const d = (way.pts[i][0] - x) ** 2 + (way.pts[i][1] - z) ** 2;
    if (d < least) {
      least = d;
      best = i;
    }
  }
  return way.at[best];
}
/**
 * How far along a way through few points the spot nearest (x, z) lies, on the stretches between its points too.
 * @param {{ pts: number[][], at: number[], closed: boolean }} way - The way.
 * @param {number} x - Metres.
 * @param {number} z - Metres.
 * @returns {number} Metres along it.
 */
function nearestAlong({ pts, at, closed }, x, z) {
  let best = 0,
    least = Infinity;
  for (let i = 1; i < pts.length + closed; i++) {
    const [ax, az] = pts[i - 1],
      [bx, bz] = pts[i % pts.length],
      [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      away = Math.hypot(ax + dx * share - x, az + dz * share - z);
    if (away < least) [least, best] = [away, lerp(at[i - 1], at[i], share)];
  }
  return best;
}
/**
 * The point a `share` of the way along a row of points, each step between two of them counted alike however long it is: a quick
 * place on a ridge's crest or a shore's line whose points stand about evenly.
 * @param {number[][]} points - [x, z] points, at least two; what stands after the first two numbers of one is not read.
 * @param {number} share - 0 at the first point to 1 at the last.
 * @returns {number[]} [x, z].
 */
function pointOfRow(points, share) {
  const place = share * (points.length - 1),
    before = Math.min(points.length - 2, Math.floor(place)),
    past = place - before,
    [a, b] = [points[before], points[before + 1]];
  return [a[0] + (b[0] - a[0]) * past, a[1] + (b[1] - a[1]) * past];
}
/**
 * A place every so often along each straight of a line, by turns on either side of it: lamp posts, trees, watch fires, milestones.
 * @param {number[][]} points - [x, z] points, metres.
 * @param {{ first: number, step: number, side?: number }} o - Metres from the beginning of each straight to its first place, from one to the next, and
 *   the side the first is on: 1, or -1 for the other.
 * @returns {{ x: number, z: number, outX: number, outZ: number }[]} Each on the line itself, with the unit way out from there to its side.
 */
function sideBySide(points, { first, step, side = 1 }) {
  const places = [];
  let to = side;
  for (let i = 0; i + 1 < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i], points[i + 1]],
      long = Math.hypot(bx - ax, bz - az),
      [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    for (let at = first; at < long; at += step, to = -to) places.push({ x: ax + dx * at, z: az + dz * at, outX: -dz * to, outZ: dx * to });
  }
  return places;
}
/**
 * The ground along one side of a line, as an outline: a quay behind its edge, a beach before its shore, a verge. Its corners are cut as the line bends, and it
 * is as broad at a corner as between two, up to twice so in a sharp one.
 * @param {number[][]} points - [x, z] points, metres.
 * @param {number} wide - How broad, metres: to the right of who walks along it, to the left where it is less than 0.
 * @param {object} [o]
 * @param {number} [o.from=0] Where the first edge lies, metres from the line with the same sign convention.
 * @param {boolean} [o.smooth=false] Follow the chord through neighbouring points round a soft bend instead of keeping a sharp corner.
 * @returns {number[][]} The first and the other edge, back to its beginning.
 */
function stripBeside(points, wide, { from = 0, smooth = false } = {}) {
  const edge = off =>
    points.map((point, i) => {
      const [before, after] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
        wayOf = ([ax, az], [bx, bz]) => {
          const long = Math.hypot(bx - ax, bz - az) || 1;
          return [(bx - ax) / long, (bz - az) / long];
        },
        direction = smooth && wayOf(before, after);
      if (direction) return [point[0] - direction[1] * off, point[1] + direction[0] * off];
      const [first, second] = [
          i ? wayOf(before, point) : wayOf(point, after),
          i + 1 < points.length ? wayOf(point, after) : wayOf(before, point),
        ],
        [x, z] = [first[0] + second[0], first[1] + second[1]],
        long = Math.hypot(x, z) || 1,
        reach = Math.min(2, 1 / Math.max(0.5, (first[0] * x + first[1] * z) / long));
      return [point[0] - (z / long) * off * reach, point[1] + (x / long) * off * reach];
    });
  return [...(from ? edge(from) : points), ...edge(wide).reverse()];
}
/**
 * The points of a ring round a place, from its +z side towards +x: a line to go round an island by, or to stand things on round a hollow.
 * @param {number | [number, number]} reach - Metres from its middle: all round, or along x and along z.
 * @param {{ x?: number, z?: number, count?: number }} [o] - Its middle, and how many points it has (48).
 * @returns {number[][]} [x, z] points, the first not said again at the end.
 */
function ringPoints(reach, { x = 0, z = 0, count = 48 } = {}) {
  const [alongX, alongZ] = typeof reach === 'number' ? [reach, reach] : reach;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    return [x + alongX * Math.sin(angle), z + alongZ * Math.cos(angle)];
  });
}

/**
 * Places along both sides of a boat's outline, pointed at either end: stones set in the shape of a ship, the ribs of a hull, a bed of flowers.
 * @param {{ long: number, wide: number, count: number }} o - Metres from point to point and across its middle, and how many places a side has.
 * @returns {{ aside: number, ahead: number, side: number, share: number, turn: number }[]} Each place, `aside` and `ahead` of its middle; its side, 1 or
 *   -1; how far along it lies, 0 to 1; and how far the outline has turned from the way ahead there, radians. The two points are not among them.
 */
function boatLine({ long, wide, count }) {
  return [-1, 1].flatMap(side =>
    Array.from({ length: count }, (_, i) => {
      const share = (i + 1) / (count + 1);
      return {
        ...{ aside: side * 2 * wide * share * (1 - share), ahead: (share - 0.5) * long, side, share },
        turn: Math.atan((side * 2 * wide * (1 - 2 * share)) / long),
      };
    }),
  );
}
/**
 * Places one after another along a spiral, as many metres from each to the next: tiles in a floor, the steps of a dance, a queue that winds in.
 * @param {{ from: number, to: number, grows: number, step: number }} o - Metres from the middle to the first place, and to where it ends; how many it
 *   goes out by for each radian; and from place to place.
 * @returns {{ x: number, z: number, angle: number }[]} Each place, and the bearing it lies on from the middle, radians from -z towards +x.
 */
function spiralPoints({ from, to, grows, step }) {
  const places = [];
  for (let angle = 0, reach = from; reach <= to; reach = from + angle * grows) {
    places.push({ x: reach * Math.sin(angle), z: -reach * Math.cos(angle), angle });
    angle += step / reach;
  }
  return places;
}
/**
 * How far north or south a row of points lies at an `x`: a river's middle under a ford, a road's under a gate, a shore as one goes along it. Past its ends
 * it goes on as its last step ran, or, `level`, stays at the height of the end.
 * @param {number[][]} points - [x, z] points, at least two, each further along x than the one before.
 * @param {number} x
 * @param {{ level?: boolean }} [o]
 * @returns {number} Its z.
 */
function lineAt(points, x, { level = false } = {}) {
  const past = points.findIndex(([to]) => x <= to),
    k = past < 0 ? points.length - 1 : Math.max(1, past),
    [[ax, az], [bx, bz]] = points.slice(k - 1, k + 1),
    at = level ? Math.min(bx, Math.max(ax, x)) : x;
  return az + ((bz - az) * (at - ax)) / (bx - ax);
}

export {
  along,
  boatLine,
  course,
  lineAt,
  nearestAlong,
  nearestOn,
  passage,
  pointOfRow,
  ringPoints,
  sideBySide,
  spiralPoints,
  stripBeside,
  wayThrough,
};
