/**
 * Ways something moves along, sampled by distance (roads through their points, smooth closed courses, passages between two
 * places), and the point and heading at so many metres along one. Pure arithmetic in metres on the ground plane, [x, z].
 *
 * @level matter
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
 * How far north or south a row of points lies at an `x`: a river's middle under a ford, a road's under a gate. Past its ends it goes on as its
 * last step ran.
 * @param {number[][]} points - [x, z] points, at least two, each further along x than the one before.
 * @param {number} x
 * @returns {number} Its z.
 */
function lineAt(points, x) {
  const past = points.findIndex(([to]) => x <= to),
    k = past < 0 ? points.length - 1 : Math.max(1, past),
    [[ax, az], [bx, bz]] = points.slice(k - 1, k + 1);
  return az + ((bz - az) * (x - ax)) / (bx - ax);
}

export { along, course, lineAt, nearestAlong, nearestOn, passage, pointOfRow, wayThrough };
