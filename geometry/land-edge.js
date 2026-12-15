/**
 * Land past a land's edge, so that no horizon is empty. Three things, each plain arrays that the caller makes meshes of:
 *
 * - {@link landEdgeGrid}: the border's own ground carried outward on a grid that is fine along the land and coarse far
 *   out. Where the sea meets the border the ground sinks to the sea's floor, so a cape that reaches the edge tapers off to
 *   a point instead of running on as a strip to the horizon; a border along land, or across a river's bed, is carried as
 *   it was. The same grid carries the sea's sheet ({@link landEdgeArrays}).
 * - {@link createFarCoasts}: land the sheet does not hold but that lies in sight of it across the water, rising out of the
 *   sea past the edge as the land's own plain does.
 * - {@link landEdgeRings}: rings of square outline round a land whose border is level all round, each point taking the
 *   border's colour and going over to the land's mean colour further out.
 *
 * `terrain-extension.js` is a third layout: rings that grow by a factor, joined to a mesh's own border vertices.
 * @module
 */

import { clamp, lerp, sstep } from '../math/scalar.js';
import { outlineDistance, outlineEdges } from './shore-grid.js';

/** The shape of the ground carried past a land's edge, in metres unless said. */
export const LAND_EDGE_SHAPE = {
  /** Under the sea's level below which the border is the sea's floor, not a river's bed or a beach. */
  seaFloor: 2,
  /** Readings each way along the border, out to a point's own distance past it. */
  along: 6,
  /** Either side of a cape's taper over which its land falls to the sea's floor. */
  coastRamp: 250,
  /** Over how many metres past the border the sea's floor shelves down, and how many metres deeper. */
  shelf: [300, 20],
  /** How many times closer the grid's lines are along the land and in the rings just past it than far out (a twelfth of the land apart). */
  fine: 8,
  /** Refine the grid where a border chord misses the sheet's samples by more than this height. */
  edgeTolerance: Infinity,
  /** The outer land lies this far under the border's own ground, so the land's own mesh covers the seam. */
  under: 0.4,
};

/**
 * The outer land's grid of a square sheet: its lines along each axis, the indices of the lines on the sheet's edges, and
 * its height at each point (NaN within the sheet, where the land's own mesh lies).
 * @param {object} options
 * @param {{ x0: number, z0: number, size: number, spacing: number }} options.sheet - The land's sheet.
 * @param {(x: number, z: number) => number} options.heightAt - The land's ground, asked on the sheet and along its edges.
 * @param {number} options.sea - The sea's level.
 * @param {(x: number, z: number) => number} [options.farHeight] - Land past the edge that the sheet leaves out, and its sea's floor; -Infinity where there is none ({@link createFarCoasts}).
 * @param {(x: number, z: number) => (number | null)} [options.covered] - The height to lay the grid at where another sheet is drawn over it, else null.
 * @param {number} [options.reach=3] - How many times the land's size the grid runs out each way.
 * @param {number} [options.rings=2] - How many of the coarse rings just past the land are drawn fine: more where a far shore must be followed.
 * @param {{ over: number, spread?: number, to: (x: number, z: number) => number, wander?: (x: number, z: number) => number }} [options.fade] - For a
 * land whose ground runs to its border at its full height (a range or a plateau cut by the window) rather than settling to a plain
 * there: a border along land is carried out as the mean of the border either side, over a stretch as wide as the point lies past
 * it, so its ridges broaden and lower with distance, and eases to `to`'s height by `over` metres out (`spread` metres over which
 * the border cross-section blends into that broadened mean, defaulting to `over * 0.4`). `wander` (-1 to 1, smooth)
 * shifts that stretch along the border by up to half the point's distance past it, so the ridges bend as they run out rather
 * than keep the line of the grid. Without a fade a border along land is carried as it is, which suits a plain and a river's bed.
 * @param {Partial<typeof LAND_EDGE_SHAPE>} [options.shape] - Changes to {@link LAND_EDGE_SHAPE}.
 * @returns {{ axis: number[], n: number, first: number, last: number, height: Float32Array, x0: number, z0: number }} `axis`:
 * each line's offset from the sheet's first edge; `n`: cells to a side; `first` and `last`: the lines on the sheet's edges;
 * `height`: one to a point, row by row.
 */
export function landEdgeGrid({
  sheet: L,
  heightAt,
  sea: seaLevel,
  farHeight = () => -Infinity,
  covered = () => null,
  reach = 3,
  rings = 2,
  fade = null,
  shape = {},
}) {
  const {
    seaFloor: SEA_FLOOR,
    along: ALONG,
    coastRamp: COAST_RAMP,
    shelf: SHELF,
    fine: FINE,
    edgeTolerance,
    under: UNDER,
  } = { ...LAND_EDGE_SHAPE, ...shape };
  let edges = null; // for each edge of the sheet, the distance along it from each of its points to the nearest sea
  // The height carried past the sheet's edge to (x, z): the border's own, sunk to the sea's floor where the sea meets the border
  // within the point's distance past it. The land falls to the bed over COAST_RAMP either side of the taper's line, so the
  // waterline runs along it.
  function heightPast(x, z) {
    const cx = clamp(x, L.x0, L.x0 + L.size),
      cz = clamp(z, L.z0, L.z0 + L.size),
      pastX = Math.abs(x - cx),
      pastZ = Math.abs(z - cz),
      own = heightAt(cx, cz);
    if (!pastX && !pastZ) return own;
    let low = own,
      sum = 0,
      count = 0,
      margin = Infinity; // how much further the nearest sea lies along the border than the point lies past it
    const shift = fade?.wander ? fade.wander(x, z) * 0.5 : 0; // how far the stretch averaged wanders, as a share of the distance past
    const along = (past, at, toSea) => {
      for (let k = -ALONG; k <= ALONG; k++) {
        low = Math.min(low, at((k / ALONG) * past));
        const h = at((k / ALONG + shift) * past);
        sum += h;
        count++;
      }
      margin = Math.min(margin, toSea - past);
    };
    // along a north or south edge, and along a west or east edge
    if (pastZ > 0) along(pastZ, s => heightAt(clamp(cx + s, L.x0, L.x0 + L.size), cz), seaAlong(cz > L.z0 ? 1 : 0, cx - L.x0));
    if (pastX > 0) along(pastX, s => heightAt(cx, clamp(cz + s, L.z0, L.z0 + L.size)), seaAlong(cx > L.x0 ? 3 : 2, cz - L.z0));
    const across = farHeight(x, z), // land the sheet leaves out that lies out there, and its sea's floor
      past = Math.max(pastX, pastZ);
    // the border's land as carried out to the point: as it is, or, where it or the border beside it stands above the fade's ground,
    // broadened, lowered and eased to it (a river's bed or a low shore that meets low border is carried as it is)
    let land = own;
    const ground = fade ? fade.to(x, z) : 0,
      mean = count ? sum / count : own;
    if (fade && Math.max(own, mean) > ground) {
      const spread = lerp(own, mean, sstep(0, fade.spread ?? fade.over * 0.4, past));
      land = Math.max(lerp(spread, ground, sstep(0, fade.over, past)), ground);
    }
    if (margin === Infinity) return Math.max(land, across);
    const bed = low - SHELF[1] * sstep(0, SHELF[0], past);
    return Math.max(lerp(bed, land, sstep(-COAST_RAMP, COAST_RAMP, margin)), across);
  }
  // The distance in metres along edge `side` of the sheet (0 north, 1 south, 2 west, 3 east) from the point `at` metres along it
  // to the nearest of its points where the sea is (Infinity where there is none): worked out once for every point of each edge,
  // in two passes, so that it changes smoothly along the edge.
  function seaAlong(side, at) {
    if (!edges) {
      const n = Math.round(L.size / L.spacing) + 1,
        sea = seaLevel - SEA_FLOOR;
      edges = [0, 1, 2, 3].map(e => {
        const d = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const t = i * L.spacing,
            h = e < 2 ? heightAt(L.x0 + t, e ? L.z0 + L.size : L.z0) : heightAt(e > 2 ? L.x0 + L.size : L.x0, L.z0 + t);
          d[i] = h < sea ? 0 : i ? d[i - 1] + L.spacing : Infinity;
        }
        for (let i = n - 2; i >= 0; i--) d[i] = Math.min(d[i], d[i + 1] + L.spacing);
        return d;
      });
    }
    const d = edges[side],
      u = clamp(at / L.spacing, 0, d.length - 1),
      i = Math.min(Math.floor(u), d.length - 2);
    return d[i] === Infinity || d[i + 1] === Infinity ? Math.min(d[i], d[i + 1]) : lerp(d[i], d[i + 1], u - i);
  }
  // The coordinates, from the sheet's edge, of the grid's lines along one axis: a twelfth of the sheet apart far out, and FINE
  // times closer along the sheet and in the `rings` rings past it, so that a cape or a bay that meets the border is followed.
  function outerAxis(size, reach, rings) {
    const step = size / 12,
      fine = step / FINE,
      axis = [];
    for (let i = 0; i < reach * 12 - rings; i++) axis.push(-reach * size + i * step);
    for (let k = 0; k < FINE * rings; k++) axis.push(-rings * step + k * fine);
    for (let k = 0; k < 12 * FINE; k++) axis.push(k * fine);
    for (let k = 0; k < FINE * rings; k++) axis.push(size + k * fine);
    for (let i = 0; i < reach * 12 + 1 - rings; i++) axis.push(size + rings * step + i * step);
    return axis;
  }
  const coarseAxis = outerAxis(L.size, reach, rings),
    first = reach * 12 - rings + FINE * rings, // the first line on the sheet's edge
    axis = Number.isFinite(edgeTolerance) ? refineBorderAxis(coarseAxis, L, heightAt, edgeTolerance) : coarseAxis,
    n = axis.length - 1,
    last = axis.indexOf(L.size),
    height = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = L.x0 + axis[i],
        z = L.z0 + axis[j],
        hidden = i > first && i < last && j > first && j < last,
        laid = hidden ? null : covered(x, z);
      height[j * (n + 1) + i] = hidden ? NaN : laid !== null ? laid : heightPast(x, z) - UNDER;
    }
  return { axis, n, first, last, height, x0: L.x0, z0: L.z0 };
}

// Sample all four edges on the terrain's own grid so the outer triangles follow steep cuts that a broad chord can miss.
function refineBorderAxis(axis, { x0, z0, size, spacing }, heightAt, tolerance) {
  const border = [
    offset => heightAt(x0 + offset, z0),
    offset => heightAt(x0 + offset, z0 + size),
    offset => heightAt(x0, z0 + offset),
    offset => heightAt(x0 + size, z0 + offset),
  ];
  const refined = [axis[0]];
  function append(start, end) {
    let error = tolerance,
      split = start;
    for (const sample of border) {
      const from = sample(start),
        to = sample(end);
      for (let offset = (Math.floor(start / spacing) + 1) * spacing; offset < end; offset += spacing) {
        const miss = Math.abs(sample(offset) - lerp(from, to, (offset - start) / (end - start)));
        if (miss <= error) continue;
        error = miss;
        split = offset;
      }
    }
    if (split > start) {
      append(start, split);
      append(split, end);
    } else {
      refined.push(end);
    }
  }
  for (let i = 1; i < axis.length; i++) {
    const start = axis[i - 1],
      end = axis[i];
    if (start >= 0 && end <= size) append(start, end);
    else refined.push(end);
  }
  return refined;
}

/**
 * The grid's height at a place, on the triangles {@link landEdgeArrays} draws, so a test of the outer land (is this sea, how
 * high does a camera stand) agrees with what is seen there.
 * @param {{ axis: number[], n: number, height: Float32Array, x0: number, z0: number }} grid - {@link landEdgeGrid}'s.
 * @param {number} x
 * @param {number} z
 * @returns {number} NaN off the grid, and within the sheet where the grid has no height.
 */
export function landEdgeHeightAt({ axis, n, height, x0, z0 }, x, z) {
  const i = lineBelow(axis, x - x0),
    j = lineBelow(axis, z - z0);
  if (i < 0 || j < 0) return NaN;
  const u = (x - x0 - axis[i]) / (axis[i + 1] - axis[i]),
    v = (z - z0 - axis[j]) / (axis[j + 1] - axis[j]),
    a = j * (n + 1) + i,
    east = height[a + 1],
    south = height[a + n + 1];
  // the cell's two triangles meet on the diagonal from its east corner to its south one
  return u + v <= 1
    ? height[a] + (east - height[a]) * u + (south - height[a]) * v
    : height[a + n + 2] + (south - height[a + n + 2]) * (1 - u) + (east - height[a + n + 2]) * (1 - v);
}

/** The last of the ascending lines at or before `offset` that has a line after it, or -1 when `offset` lies off them. */
function lineBelow(axis, offset) {
  if (!(offset >= axis[0] && offset <= axis.at(-1))) return -1;
  let low = 0,
    high = axis.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (axis[mid] <= offset) low = mid;
    else high = mid;
  }
  return low;
}

/**
 * The arrays of a mesh over a grid's points, its cells two triangles facing up.
 * @param {{ axis: number[], n: number, x0: number, z0: number }} grid - {@link landEdgeGrid}'s.
 * @param {(k: number) => number} y - The height of point `k`.
 * @param {(i: number, j: number) => boolean} keep - Whether cell (i, j) is drawn.
 * @returns {{ position: Float32Array, index: number[] }} World positions, and the triangles' indices.
 */
export function landEdgeArrays({ axis, n, x0, z0 }, y, keep) {
  const position = new Float32Array((n + 1) * (n + 1) * 3),
    index = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) position.set([x0 + axis[i], y(j * (n + 1) + i), z0 + axis[j]], (j * (n + 1) + i) * 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (!keep(i, j)) continue;
      const a = j * (n + 1) + i;
      index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  return { position, index };
}

/**
 * Land past a land's edge that lies in sight of it across the water: coasts given as outlines, whose land rises out of the
 * sea as the caller's plain does from its own shore.
 * @param {object} options
 * @param {[number, number][][]} options.coasts - Each coast's outline, as X/Z points.
 * @param {(d: number) => number} options.plain - The height of the plain `d` metres inland of a shore (negative: out to sea).
 * @param {(x: number, z: number) => number} [options.warp] - Metres the shore line wanders at a place.
 * @param {(x: number, z: number, d: number) => number} [options.swell] - Metres the plain swells at a place `d` metres inland.
 * @param {number} [options.shelfReach=900] - Metres off a coast within which its sea's floor shelves up to it: past that there is none.
 * @returns {(x: number, z: number) => number} The height of the far land at a place, and of its sea's floor near it; -Infinity where it has none.
 */
export function createFarCoasts({ coasts, plain, warp = () => 0, swell = () => 0, shelfReach = 900 }) {
  // the outlines' edges and their bounds
  const outlined = coasts.map(coast => ({
    edges: outlineEdges(coast),
    x0: Math.min(...coast.map(p => p[0])) - shelfReach,
    x1: Math.max(...coast.map(p => p[0])) + shelfReach,
    z0: Math.min(...coast.map(p => p[1])) - shelfReach,
    z1: Math.max(...coast.map(p => p[1])) + shelfReach,
  }));
  return function farHeight(x, z) {
    let d = -Infinity;
    for (const o of outlined) if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) d = Math.max(d, outlineDistance(o.edges, x, z));
    if (d < -shelfReach) return -Infinity;
    d += warp(x, z);
    return plain(d) + swell(x, z, d);
  };
}

// The point at t (0 to 4, once round) on a square outline of half size h about the origin: a side for each whole of t.
function squareAt(t, h, out) {
  const side = Math.floor(t) % 4,
    f = (t - Math.floor(t)) * 2 - 1;
  out[0] = [f, 1, -f, -1][side] * h;
  out[1] = [-1, f, 1, -f][side] * h;
  return out;
}

/**
 * Rings of square outline round a square land whose border is level, from the border out to the far haze, as the arrays of
 * one mesh in two groups (near and far, for two materials). Each point takes the colour of the border where it leaves it,
 * going over to the border's mean colour further out, so that looking along the border, or out over it, it is the same
 * plain running on.
 * @param {object} options
 * @param {number} options.half - Half the size of the innermost ring, in metres (just inside the land's border).
 * @param {number[]} options.past - Metres past that ring of each ring, the first 0.
 * @param {number} options.along - Metres along the border between two points of the first ring.
 * @param {number} options.level - The ground's height at the border all round.
 * @param {(x: number, z: number, past: number) => number} [options.swell] - Metres the plain swells at a place `past` metres out.
 * @param {(x: number, z: number, out: number[]) => number[]} options.colourAt - The land's colour at the border point nearest a place, in linear light.
 * @param {[number, number]} options.meanFrom - Metres past the border where its own colour begins to give way to the mean, and has.
 * @param {number} options.nearRings - How many rings from the border are in the near group.
 * @param {number} [options.grain=9] - Metres of ground to one unit of the texture coordinates, as the land's own mesh has them.
 * @param {number} [options.x=0] - World X of the land's centre.
 * @param {number} [options.z=0] - World Z of the land's centre.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, uv: Float32Array, index: number[], nearCount: number }}
 * The mesh's arrays (its normals straight up: a caller that wants them smooth works them out from the triangles), and how
 * many of its indices belong to the near group.
 */
export function landEdgeRings({
  half,
  past: PAST,
  along,
  level,
  swell = () => 0,
  colourAt,
  meanFrom,
  nearRings,
  grain = 9,
  x: cx = 0,
  z: cz = 0,
}) {
  const inner = half,
    count = Math.round((8 * inner) / along),
    rings = PAST.length,
    position = new Float32Array(rings * count * 3),
    normal = new Float32Array(rings * count * 3),
    color = new Float32Array(rings * count * 3),
    uv = new Float32Array(rings * count * 2),
    xz = [0, 0],
    edge = [0, 0, 0],
    mean = [0, 0, 0],
    // a place on the ring `out` metres past the innermost, t of the way round (0 to 4)
    ringAt = (t, out) => {
      squareAt(t, inner + out, xz);
      if (cx) xz[0] += cx;
      if (cz) xz[1] += cz;
      return xz;
    };
  for (let i = 0; i < count; i++) {
    ringAt((i / count) * 4, 0);
    colourAt(xz[0], xz[1], edge);
    for (let c = 0; c < 3; c++) mean[c] += edge[c] / count;
  }
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < count; i++) {
      const p = r * count + i,
        past = PAST[r];
      ringAt((i / count) * 4, past);
      const [x, z] = xz;
      position[p * 3] = x;
      position[p * 3 + 1] = level + swell(x, z, past);
      position[p * 3 + 2] = z;
      normal[p * 3 + 1] = 1;
      const toMean = sstep(meanFrom[0], meanFrom[1], past);
      ringAt((i / count) * 4, 0);
      colourAt(xz[0], xz[1], edge);
      for (let c = 0; c < 3; c++) color[p * 3 + c] = edge[c] + (mean[c] - edge[c]) * toMean;
      uv[p * 2] = x / grain;
      uv[p * 2 + 1] = z / grain;
    }
  const index = [];
  let nearCount = 0;
  for (let r = 0; r < rings - 1; r++) {
    if (r === nearRings) nearCount = index.length;
    for (let i = 0; i < count; i++) {
      const a = r * count + i,
        b = r * count + ((i + 1) % count),
        c = a + count,
        d = b + count;
      index.push(a, b, c, b, d, c); // facing up
    }
  }
  return { position, normal, color, uv, index, nearCount };
}
