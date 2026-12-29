/**
 * What a line of sight meets, in numbers: rays and narrow cones against segments, capsules, boxes and triangles. A ray is one
 * record ({@link createSightRay}), written over for the next line, so that asking thousands of them makes nothing; what it
 * meets is answered as the distance to it, or -1. Lengths are metres. Pure: no Three.js, no DOM.
 *
 * ```js
 * const ray = createSightRay(); // from the origin along +z until it is told otherwise
 * const near = pointSegmentDistance([1, 1, 0], [0, 0, 0], [0, 2, 0]);
 * ```
 *
 * @level matter
 * @need to know where a line of sight meets a body, a box or a triangle
 * @module
 */
import { clamp } from '../numbers/scalar.js';

/**
 * A line of sight: from `x, y, z` along the unit direction `dx, dy, dz`, looked at between `from` and `to` metres along it.
 * `spread` is the tangent of its half angle: above 0 it is a narrow cone and meets what comes that near it.
 * @typedef {{ x: number, y: number, z: number, dx: number, dy: number, dz: number, from: number, to: number, spread: number }} SightRay
 */

/**
 * Makes a line of sight to be written into and asked again and again.
 * @returns {SightRay} One from the origin along +Z that reaches no distance yet.
 */
export function createSightRay() {
  return { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, from: 0, to: 0, spread: 0 };
}

const dot3 = (ax, ay, az, bx, by, bz) => ax * bx + ay * by + az * bz;
const _close = { t: 0, dist: 0 };
const _span = { near: 0, far: 0 };

// The closest approach of a ray to the segment a-b, in `_close`.
function approach(ray, ax, ay, az, bx, by, bz) {
  const { x, y, z, dx, dy, dz, from, to } = ray;
  const ux = bx - ax,
    uy = by - ay,
    uz = bz - az;
  const wx = x - ax,
    wy = y - ay,
    wz = z - az;
  const alike = dot3(dx, dy, dz, ux, uy, uz), // how far the segment runs along the ray
    lengthSquared = dot3(ux, uy, uz, ux, uy, uz),
    alongRay = dot3(dx, dy, dz, wx, wy, wz),
    alongSegment = dot3(ux, uy, uz, wx, wy, wz),
    spare = lengthSquared - alike * alike; // 0 when the two run side by side
  let reached, share;
  if (lengthSquared < 1e-12) {
    share = 0;
    reached = clamp(-alongRay, from, to);
  } else if (spare < 1e-12) {
    reached = from;
    share = clamp((alike * reached + alongSegment) / lengthSquared, 0, 1);
  } else {
    reached = clamp((alike * alongSegment - lengthSquared * alongRay) / spare, from, to);
    share = (alike * reached + alongSegment) / lengthSquared;
    if (share < 0) {
      share = 0;
      reached = clamp(-alongRay, from, to);
    } else if (share > 1) {
      share = 1;
      reached = clamp(alike - alongRay, from, to);
    }
  }
  _close.t = reached;
  _close.dist = Math.hypot(
    x + dx * reached - (ax + ux * share),
    y + dy * reached - (ay + uy * share),
    z + dz * reached - (az + uz * share),
  );
  return _close;
}

/**
 * The closest approach of a ray, between its `from` and `to`, to a segment.
 * @param {SightRay} ray
 * @param {ArrayLike<number>} a - One end of the segment, `[x, y, z]`.
 * @param {ArrayLike<number>} b - Its other end.
 * @returns {{ t: number, dist: number }} How far along the ray, and how far apart there; one record, overwritten by the next call.
 */
export function raySegmentClosest(ray, a, b) {
  return approach(ray, a[0], a[1], a[2], b[0], b[1], b[2]);
}

/**
 * How far a point stands from the nearest place on a segment.
 * @param {ArrayLike<number>} point - `[x, y, z]`.
 * @param {ArrayLike<number>} a - One end of the segment.
 * @param {ArrayLike<number>} b - Its other end; the same as `a` for a single place.
 * @returns {number} Metres.
 */
export function pointSegmentDistance(point, a, b) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2];
  const lengthSquared = ux * ux + uy * uy + uz * uz;
  const share =
    lengthSquared > 1e-10 ? clamp(((point[0] - a[0]) * ux + (point[1] - a[1]) * uy + (point[2] - a[2]) * uz) / lengthSquared, 0, 1) : 0;
  return Math.hypot(point[0] - (a[0] + ux * share), point[1] - (a[1] + uy * share), point[2] - (a[2] + uz * share));
}

// Narrows `_span` to where a ray is between two planes across one axis; false when it is nowhere between them.
function between(origin, direction, low, high) {
  if (Math.abs(direction) < 1e-12) return origin >= low && origin <= high;
  const inverse = 1 / direction,
    first = (low - origin) * inverse,
    second = (high - origin) * inverse,
    enters = first > second ? second : first,
    leaves = first > second ? first : second;
  if (enters > _span.near) _span.near = enters;
  if (leaves < _span.far) _span.far = leaves;
  return _span.near <= _span.far;
}

/**
 * How far along a ray an upright box is entered.
 * @param {SightRay} ray - Looked at from its beginning to its `to`.
 * @param {ArrayLike<number>} bounds - `[x0, y0, z0, x1, y1, z1]`, or many such in a row.
 * @param {number} [offset=0] - Where in `bounds` the box begins.
 * @param {number} [pad=0] - Metres the box is taken larger by on every side.
 * @returns {number} Metres, 0 from inside it, or -1.
 */
export function rayAabb(ray, bounds, offset = 0, pad = 0) {
  _span.near = 0;
  _span.far = ray.to;
  if (!between(ray.x, ray.dx, bounds[offset] - pad, bounds[offset + 3] + pad)) return -1;
  if (!between(ray.y, ray.dy, bounds[offset + 1] - pad, bounds[offset + 4] + pad)) return -1;
  if (!between(ray.z, ray.dz, bounds[offset + 2] - pad, bounds[offset + 5] + pad)) return -1;
  return _span.near <= ray.to ? _span.near : -1;
}

// How far along a ray a sphere is met no further than `most` (0 from inside it), or -1.
function raySphere(ray, center, radius, most) {
  const mx = ray.x - center[0],
    my = ray.y - center[1],
    mz = ray.z - center[2];
  const along = mx * ray.dx + my * ray.dy + mz * ray.dz;
  const outside = mx * mx + my * my + mz * mz - radius * radius;
  if (outside <= 0) return 0;
  if (along > 0) return -1;
  const under = along * along - outside;
  if (under < 0) return -1;
  const reached = -along - Math.sqrt(under);
  return reached >= 0 && reached <= most ? reached : -1;
}

/**
 * How far along a ray a capsule is met: all that stands within `radius` of a segment.
 * @param {SightRay} ray - Looked at from its beginning to its `to`.
 * @param {ArrayLike<number>} start - One end of the segment, `[x, y, z]`.
 * @param {ArrayLike<number>} end - Its other end; the same as `start` for a sphere.
 * @param {number} radius - Metres.
 * @returns {number} Metres, 0 from inside it, or -1.
 */
export function rayCapsule(ray, start, end, radius) {
  const { dx, dy, dz, to } = ray;
  const ux = end[0] - start[0],
    uy = end[1] - start[1],
    uz = end[2] - start[2];
  const lengthSquared = ux * ux + uy * uy + uz * uz;
  if (lengthSquared < 1e-10) return raySphere(ray, start, radius, to);
  const wx = ray.x - start[0],
    wy = ray.y - start[1],
    wz = ray.z - start[2];
  const alike = ux * dx + uy * dy + uz * dz;
  const alongSegment = ux * wx + uy * wy + uz * wz;
  const alongRay = dx * wx + dy * wy + dz * wz;
  const apartSquared = wx * wx + wy * wy + wz * wz;
  const share = clamp(alongSegment / lengthSquared, 0, 1);
  if (Math.hypot(wx - ux * share, wy - uy * share, wz - uz * share) <= radius) return 0;
  let best = Infinity;
  // where it meets the round wall between the two ends: a square equation
  const square = lengthSquared - alike * alike,
    half = lengthSquared * alongRay - alongSegment * alike,
    rest = lengthSquared * apartSquared - alongSegment * alongSegment - radius * radius * lengthSquared,
    under = half * half - square * rest;
  if (under >= 0 && square > 1e-12) {
    const reached = (-half - Math.sqrt(under)) / square,
      up = alongSegment + reached * alike;
    if (reached >= 0 && reached <= to && up >= 0 && up <= lengthSquared) best = reached;
  }
  const first = raySphere(ray, start, radius, Math.min(to, best));
  if (first >= 0 && first < best) best = first;
  const second = raySphere(ray, end, radius, Math.min(to, best));
  if (second >= 0 && second < best) best = second;
  return best <= to ? best : -1;
}

/**
 * How far along a line of sight, or a narrow cone about it (its `spread`), a triangle is met.
 * @param {SightRay} ray
 * @param {ArrayLike<number>} corners - The triangle's three points in a row, `[ax, ay, az, bx, by, bz, cx, cy, cz]`, or many such.
 * @param {number} offset - Where in `corners` the triangle begins.
 * @param {number} side - Which of its faces is there, as Three.js has it: 0 the front only, 1 the back only, 2 both.
 * @returns {number} Metres, or -1.
 */
export function coneHitsTriangle(ray, corners, offset, side) {
  const { dx, dy, dz, from, to, spread } = ray;
  const ax = corners[offset],
    ay = corners[offset + 1],
    az = corners[offset + 2],
    bx = corners[offset + 3],
    by = corners[offset + 4],
    bz = corners[offset + 5],
    cx = corners[offset + 6],
    cy = corners[offset + 7],
    cz = corners[offset + 8];
  const e1x = bx - ax,
    e1y = by - ay,
    e1z = bz - az;
  const e2x = cx - ax,
    e2y = cy - ay,
    e2z = cz - az;
  const facing = dx * (e1y * e2z - e1z * e2y) + dy * (e1z * e2x - e1x * e2z) + dz * (e1x * e2y - e1y * e2x);
  if (side === 0 && facing >= 0) return -1;
  if (side === 1 && facing <= 0) return -1;
  // the line itself (after Möller and Trumbore)
  const px = dy * e2z - dz * e2y,
    py = dz * e2x - dx * e2z,
    pz = dx * e2y - dy * e2x;
  const slant = e1x * px + e1y * py + e1z * pz;
  if (side === 0 ? slant > 1e-10 : side === 1 ? slant < -1e-10 : Math.abs(slant) >= 1e-10) {
    const inverse = 1 / slant,
      tx = ray.x - ax,
      ty = ray.y - ay,
      tz = ray.z - az;
    const alongFirst = (tx * px + ty * py + tz * pz) * inverse;
    if (alongFirst >= -1e-6 && alongFirst <= 1 + 1e-6) {
      const qx = ty * e1z - tz * e1y,
        qy = tz * e1x - tx * e1z,
        qz = tx * e1y - ty * e1x;
      const alongSecond = (dx * qx + dy * qy + dz * qz) * inverse,
        reached = (e2x * qx + e2y * qy + e2z * qz) * inverse;
      if (alongSecond >= -1e-6 && alongFirst + alongSecond <= 1 + 1e-6 && reached >= from && reached <= to) return reached;
    }
  }
  if (spread <= 0) return -1;
  // past it, but within the cone: by its nearest edge
  let nearest = Infinity,
    close = approach(ray, ax, ay, az, bx, by, bz);
  if (close.dist <= close.t * spread && close.t < nearest) nearest = close.t;
  close = approach(ray, bx, by, bz, cx, cy, cz);
  if (close.dist <= close.t * spread && close.t < nearest) nearest = close.t;
  close = approach(ray, cx, cy, cz, ax, ay, az);
  if (close.dist <= close.t * spread && close.t < nearest) nearest = close.t;
  return nearest <= to ? nearest : -1;
}
