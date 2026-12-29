/**
 * Measure the distance to a path or bake a sampled route into row-major terrain grids.
 *
 * ```js
 * const line = [
 *     [0, 0],
 *     [200, 30],
 *     [420, 10],
 *   ],
 *   road = { line, box: pathBox(line) },
 *   near = {};
 * if (nearestPathPoint(road, 100, 60, 80, near)) near.d; // metres from the road
 * ```
 *
 * @level matter
 * @need how far a place lies from a road, or a road laid into a grid of the ground
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

/**
 * Distance in world units from an X/Z point to a finite segment, including coincident endpoints.
 *
 * @param {number} x
 * @param {number} z
 * @param {[number, number]} start
 * @param {[number, number]} end
 * @returns {number} The distance.
 */
export function segmentDistance(x, z, start, end) {
  const dx = end[0] - start[0],
    dz = end[1] - start[1];
  const px = x - start[0],
    pz = z - start[1];
  const fraction = clamp((px * dx + pz * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - dx * fraction, pz - dz * fraction);
}

/**
 * How far a point is from the nearest place on an open line of several stretches: a wall, a road, a river.
 *
 * @param {[number, number][]} line Its points, `[x, z]`, at least two.
 * @param {number} x
 * @param {number} z
 * @returns {number} The distance, in the units of the points.
 */
export function lineDistance(line, x, z) {
  let least = Infinity;
  for (let i = 1; i < line.length; i++) least = Math.min(least, segmentDistance(x, z, line[i - 1], line[i]));
  return least;
}

/**
 * The place on an open line nearest to a point, as a gate, a tower or a milestone is told along a wall or a road.
 *
 * @param {[number, number][]} line Its points, `[x, z]`, at least two.
 * @param {number} x
 * @param {number} z
 * @returns {{ along: number, away: number, aside: [number, number], long: number }} `along`, how far from the line's beginning it is, and `away` from the
 *   point; `aside`, the way to the line's right there, one unit long; `long`, the length of the whole line.
 */
export function nearestOnLine(line, x, z) {
  let long = 0,
    nearest = { away: Infinity, along: 0, aside: [0, 0] };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      [dx, dz] = [line[i][0] - ax, line[i][1] - az],
      piece = Math.hypot(dx, dz),
      share = clamp(((x - ax) * dx + (z - az) * dz) / (piece * piece || 1), 0, 1),
      away = Math.hypot(x - ax - dx * share, z - az - dz * share);
    if (away < nearest.away) nearest = { away, along: long + share * piece, aside: [-dz / (piece || 1), dx / (piece || 1)] };
    long += piece;
  }
  return { ...nearest, long };
}

/**
 * Test an X/Z point against an implicitly closed polygon using the even-odd rule.
 * A horizontal scan includes its left crossing and excludes its right crossing.
 *
 * @param {[number, number][]} ring
 * @param {number} x
 * @param {number} z
 * @returns {boolean} Whether it lies inside.
 */
export function ringContains(ring, x, z) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const start = ring[i],
      end = ring[(i + 1) % ring.length];
    if (start[1] > z !== end[1] > z && x < ((end[0] - start[0]) * (z - start[1])) / (end[1] - start[1]) + start[0]) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * @param {[number, number][]} line - Ordered X/Z points in world units.
 * @returns {[number, number, number, number]} Bounds in the order [minX, maxX, minZ, maxZ].
 */
function pathBox(line) {
  const box = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of line) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.max(box[1], x);
    box[2] = Math.min(box[2], z);
    box[3] = Math.max(box[3], z);
  }
  return box;
}

const SECTION_SEGMENTS = 16,
  GROUP_SECTIONS = 12; // sections of a long line to one box about them all

/**
 * Bounds of successive sections of an immutable polyline for repeated distance queries.
 * The common endpoint belongs to both sections. A short line needs only its outer box.
 *
 * @param {[number, number][]} line - Ordered X/Z points in world units.
 * @returns {object[]} The sections, for the other functions here.
 */
export function pathSections(line) {
  if (line.length <= SECTION_SEGMENTS + 1) return null;
  const sections = [];
  sections.last = 0; // the segment found nearest last (nearestPathPoint)
  for (let i = 0; i < line.length - 1; i += SECTION_SEGMENTS) sections.push(pathBox(line.slice(i, i + SECTION_SEGMENTS + 1)));
  if (sections.length > GROUP_SECTIONS) {
    sections.groups = [];
    for (let i = 0; i < sections.length; i += GROUP_SECTIONS) {
      const group = sections.slice(i, i + GROUP_SECTIONS);
      sections.groups.push([0, 1, 2, 3].map(k => (k % 2 ? Math.max : Math.min)(...group.map(box => box[k]))));
    }
  }
  return sections;
}
// The square of the distance from (x, z) to segment i of a line.
function segmentDistance2(line, i, x, z) {
  const [ax, az] = line[i],
    dx = line[i + 1][0] - ax,
    dz = line[i + 1][1] - az,
    fraction = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return (x - ax - dx * fraction) ** 2 + (z - az - dz * fraction) ** 2;
}
// The square of the distance from (x, z) to a box, 0 within it.
function boxDistance2(box, x, z) {
  const dx = Math.max(box[0] - x, x - box[1], 0),
    dz = Math.max(box[2] - z, z - box[3], 0);
  return dx * dx + dz * dz;
}

/**
 * Find the closest point on a path strictly inside the search radius.
 * @param {{line: [number, number][], box: ReturnType<typeof pathBox>, sections?: ReturnType<typeof pathSections>}} path - Polyline with its current bounds.
 * @param {number} x - Query X in world units.
 * @param {number} z - Query Z in world units.
 * @param {number} reach - Maximum search distance in the same units.
 * @param {{d?: number, t?: number, side?: number}} near - Caller-owned result. On a hit, d is the distance,
 *   t is the fractional segment index divided by the segment count, and side is the sign of the X/Z
 *   cross product of the segment direction with the query offset (positive for a point on the line).
 * @returns True on a hit. A miss leaves the result intact.
 */
function nearestPathPoint(path, x, z, reach, near) {
  const bounds = path.box;
  if (x < bounds[0] - reach || x > bounds[1] + reach || z < bounds[2] - reach || z > bounds[3] + reach) return false;
  let best = reach * reach,
    at = -1,
    found = 0;
  const count = path.line.length - 1,
    { sections } = path,
    groups = sections?.groups,
    span = sections ? SECTION_SEGMENTS : count,
    groupSpan = SECTION_SEGMENTS * GROUP_SECTIONS;
  // Places are asked beside one another, so the segment last found is near: only what may be nearer than it (or as near, and before
  // it) is looked at.
  if (sections) best = Math.min(best, segmentDistance2(path.line, sections.last, x, z) * (1 + 1e-9) + 1e-9);
  for (let from = 0; from < count; from += span) {
    if (groups && from % groupSpan === 0 && boxDistance2(groups[from / groupSpan], x, z) > best) {
      from += groupSpan - span;
      continue;
    }
    const end = Math.min(from + span, count);
    if (sections && boxDistance2(sections[from / SECTION_SEGMENTS], x, z) > best) continue;
    for (let i = from; i < end; i++) {
      const segmentStart = path.line[i],
        segmentEnd = path.line[i + 1],
        dx = segmentEnd[0] - segmentStart[0],
        dz = segmentEnd[1] - segmentStart[1],
        px = x - segmentStart[0],
        pz = z - segmentStart[1],
        segmentFraction = clamp((px * dx + pz * dz) / (dx * dx + dz * dz), 0, 1),
        distanceSquared = (px - dx * segmentFraction) ** 2 + (pz - dz * segmentFraction) ** 2;
      if (distanceSquared < best) {
        best = distanceSquared;
        at = (i + segmentFraction) / count;
        found = i;
        near.side = dx * pz - dz * px < 0 ? -1 : 1;
      }
    }
  }
  if (at < 0) return false;
  if (sections) sections.last = found;
  near.d = Math.sqrt(best);
  near.t = at;
  return true;
}

/**
 * Update the grid around each path sample with the smallest distance seen so far.
 * Initialise a fresh distance grid with Infinity. The radius bounds a square of candidate
 * cells, so a written distance near a corner can exceed the radius. Densify long
 * segments before stamping if intermediate positions should also contribute.
 * @param {{x0: number, z0: number, width: number, height: number, spacing: number}} layout -
 *   Origin in world units, dimensions in samples and spacing in world units.
 * @param {[number, number][]} points - Path samples in world X/Z.
 * @param {object} options
 * @param {number} options.radius - Nonnegative search extent in world units.
 * @param {Float32Array | Float64Array | number[]} options.grid - Writable row-major nearest distances.
 * @param {Float32Array | Float64Array | number[] | null} [options.valueGrid] - Optional companion grid updated when a sample wins.
 * @param {(t: number) => number} [options.valueAt] - Value at the normalized point index. Defaults to zero.
 */
function stampPath({ x0, z0, width, height, spacing }, points, { radius, grid, valueGrid, valueAt }) {
  if (!(spacing > 0) || !Number.isFinite(spacing) || !Number.isFinite(radius) || radius < 0)
    throw new RangeError('Expected positive spacing and a nonnegative radius');
  const cellRadius = Math.ceil(radius / spacing);
  for (let sampleIndex = 0; sampleIndex < points.length; sampleIndex++) {
    const px = points[sampleIndex][0],
      pz = points[sampleIndex][1],
      centreColumn = Math.round((px - x0) / spacing),
      centreRow = Math.round((pz - z0) / spacing);
    const sampleValue = valueAt ? valueAt(points.length > 1 ? sampleIndex / (points.length - 1) : 0) : 0;
    for (let j = Math.max(0, centreRow - cellRadius); j <= Math.min(height - 1, centreRow + cellRadius); j++) {
      for (let i = Math.max(0, centreColumn - cellRadius); i <= Math.min(width - 1, centreColumn + cellRadius); i++) {
        const distance = Math.hypot(i * spacing + x0 - px, j * spacing + z0 - pz),
          cellIndex = j * width + i;
        if (distance < grid[cellIndex]) {
          grid[cellIndex] = distance;
          if (valueGrid) valueGrid[cellIndex] = sampleValue;
        }
      }
    }
  }
}

export { nearestPathPoint, pathBox, stampPath };
