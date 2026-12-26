/**
 * The dry beds water has left across a plain and the trails its herds have worn.
 *
 * ```js
 * const trails = createLandTrails({ noise: createNoise(7).vnoise, stamp: stampPath });
 * ```
 *
 * @level part
 * @need dry stream beds and the trails of herds over a plain
 * @module
 */

import { spacedCurve } from '../../math/plane/curve.js';
import { clamp } from '../../math/numbers/scalar.js';

/**
 * A plain's washes and trails, in metres: how far a herd's side trails swing away from the one they follow; the spacing of the
 * samples along a dry stream bed and a herd trail, and the radius within which each is marked on the ground; the room kept round
 * a scene's ground; and the noise seeds of the trails' swing.
 */
export const LAND_TRAILS = Object.freeze({
  braid: 14,
  wash: { spacing: 2.2, radius: 14 },
  trail: { spacing: 1.5, radius: 7 },
  siteRoom: 42,
  trailSeed: 380,
  far: 99, // the distance every cell starts at, beyond any radius marked
});

/**
 * Defaults for rasterizing fine 2-channel RG distance fields of herd trails (R) and dry washes (G), in metres:
 * texel spacing (`step`), encoded distance reach per channel (`reach`), endpoint tapering length (`head`), and
 * clearance margins around roads, rivers and cleared sites.
 */
export const LAND_TRAIL_MARKS = Object.freeze({
  step: 1.5,
  reach: Object.freeze({ trail: 8, wash: 16 }),
  head: Object.freeze({ trail: 30, wash: 70 }),
  roadRoom: 9,
  riverRoom: 15,
  siteFade: 18,
});

/**
 * Test whether a world-space XZ rectangle overlaps a marks bounding box `{ x0, z0, x1, z1 }`.
 *
 * @param {{ x0: number, z0: number, x1: number, z1: number }} bounds - Marks bounds in metres.
 * @param {number} x0 - Query minimum X in metres.
 * @param {number} z0 - Query minimum Z in metres.
 * @param {number} x1 - Query maximum X in metres.
 * @param {number} z1 - Query maximum Z in metres.
 * @returns {boolean}
 */
export function boundsOverlap(bounds, x0, z0, x1, z1) {
  return x1 > bounds.x0 && x0 < bounds.x1 && z1 > bounds.z0 && z0 < bounds.z1;
}

/**
 * Rasterize herd trails (R channel) and dry washes (G channel) into a fine 2-channel `Uint8Array` distance field over
 * `bounds`, tapering each line near its ends and fading marks near roads, rivers and cleared sites. Pure arithmetic, safe for
 * workers and Node tests.
 *
 * @param {object} options
 * @param {{ trails: number[][][], washes: number[][][] }} options.paths - Sampled polylines (`[x, z]` metres).
 * @param {{ x0: number, z0: number, x1: number, z1: number }} options.bounds - World-space XZ extent in metres.
 * @param {(x: number, z: number) => number} [options.road] - Metres to the nearest road.
 * @param {(x: number, z: number) => number} [options.river] - Metres to the nearest river.
 * @param {(x: number, z: number) => number} [options.siteDistance] - Metres to the nearest cleared site.
 * @param {number} [options.siteRoom=LAND_TRAILS.siteRoom] - Inner clear radius around each site, in metres.
 * @param {Partial<typeof LAND_TRAIL_MARKS>} [options.shape] - Overrides for {@link LAND_TRAIL_MARKS}.
 * @returns {{ data: Uint8Array, width: number, height: number, rect: [number, number, number, number] }}
 */
export function rasterizeTrailMarks({ paths, bounds, road, river, siteDistance, siteRoom = LAND_TRAILS.siteRoom, shape = {} }) {
  const step = shape.step ?? LAND_TRAIL_MARKS.step,
    reach = shape.reach ? { ...LAND_TRAIL_MARKS.reach, ...shape.reach } : LAND_TRAIL_MARKS.reach,
    head = shape.head ? { ...LAND_TRAIL_MARKS.head, ...shape.head } : LAND_TRAIL_MARKS.head,
    roadRoom = shape.roadRoom ?? LAND_TRAIL_MARKS.roadRoom,
    riverRoom = shape.riverRoom ?? LAND_TRAIL_MARKS.riverRoom,
    siteFade = shape.siteFade ?? LAND_TRAIL_MARKS.siteFade;
  const { x0, z0, x1, z1 } = bounds,
    width = Math.ceil((x1 - x0) / step),
    height = Math.ceil((z1 - z0) / step),
    data = new Uint8Array(width * height * 2).fill(255);
  // `ends`: 1 when the line thins out at its head only (a gully runs into the next), 2 at both ends.
  const stamp = (path, lineReach, lineHead, ends, channel) => {
    const arc = [0];
    for (let s = 1; s < path.length; s++) arc.push(arc[s - 1] + Math.hypot(path[s][0] - path[s - 1][0], path[s][1] - path[s - 1][1]));
    for (let s = 1; s < path.length; s++) {
      const fromEnd = ends > 1 ? Math.min(arc[s], arc[arc.length - 1] - arc[s]) : arc[s],
        thin = lineReach * Math.max(0, 1 - fromEnd / lineHead) * 0.6; // the line's own distance starts this far out, so it draws narrower
      const [ax, az] = path[s - 1],
        [bx, bz] = path[s],
        dx = bx - ax,
        dz = bz - az,
        len2 = dx * dx + dz * dz || 1;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - lineReach - x0) / step)),
        i1 = Math.min(width - 1, Math.ceil((Math.max(ax, bx) + lineReach - x0) / step)),
        j0 = Math.max(0, Math.floor((Math.min(az, bz) - lineReach - z0) / step)),
        j1 = Math.min(height - 1, Math.ceil((Math.max(az, bz) + lineReach - z0) / step));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = x0 + (i + 0.5) * step,
            z = z0 + (j + 0.5) * step,
            t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1),
            near = Math.round(((Math.hypot(x - ax - dx * t, z - az - dz * t) + thin) / lineReach) * 255),
            k = (j * width + i) * 2 + channel;
          if (near < data[k]) data[k] = near;
        }
    }
  };
  for (const path of paths.trails) stamp(path, reach.trail, head.trail, 2, 0);
  for (const path of paths.washes) stamp(path, reach.wash, head.wash, 1, 1);
  // A mark fades out towards a road, running water and cleared sites.
  const hasRoad = typeof road === 'function',
    hasRiver = typeof river === 'function',
    hasSites = typeof siteDistance === 'function';
  if (hasRoad || hasRiver || hasSites)
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const k = (j * width + i) * 2;
        if (data[k] === 255 && data[k + 1] === 255) continue;
        const x = x0 + (i + 0.5) * step,
          z = z0 + (j + 0.5) * step;
        const crowded =
          (hasRoad ? Math.max(0, roadRoom - road(x, z)) / roadRoom : 0) +
          (hasRiver ? Math.max(0, riverRoom - river(x, z)) / riverRoom : 0) +
          (hasSites ? clamp((siteRoom + siteFade - siteDistance(x, z)) / siteFade, 0, 1) : 0);
        data[k] = Math.min(255, data[k] + crowded * 255);
        data[k + 1] = Math.min(255, data[k + 1] + crowded * 255);
      }
  return { data, width, height, rect: [x0, z0, 1 / (width * step), 1 / (height * step)] };
}

/**
 * Seasonal washes and the trails of herds over a plain. The washes converge on the outflow; several livestock tracks fan out
 * inland from shallow approaches, wearing the grass before the soil itself. Each is kept as the metres from every cell of the
 * ground's grid to its nearest point, and as the lines themselves for the ground's finer marks; the scene grounds the plain
 * keeps clear are remembered for the cover. Pure arithmetic over the caller's noise and distance stamper, for the page or a worker.
 *
 * @param {object} readers
 * @param {(x: number, z: number, seed: number) => number} readers.noise - Seeded value noise (`createNoise`), which swings the trails.
 * @param {(path: number[][], radius: number, distances: Float32Array) => void} readers.stamp - Writes the distance to a path's
 *  nearest point, up to `radius` metres, into a grid (one value to the ground's cell).
 * @param {Partial<typeof LAND_TRAILS>} [readers.shape] - Changes to {@link LAND_TRAILS}.
 * @returns {{ siteRoom: number, paths: { washes: number[][][], trails: number[][][] }, plan: Function, forget: Function,
 *   siteDistance: Function, clear: Function, washDistance: Function, trailDistance: Function, cover: Function }} `plan({...})` lays
 *   the washes and trails out and allocates the grids; `washDistance()`, `trailDistance()` and `cover()` give them (null before
 *   `plan` and after `forget`); `siteDistance(x, z)` is the metres to the nearest scene ground; `clear(x, z)` whether a place lies
 *   far enough from one.
 */
export function createLandTrails({ noise, stamp, shape = {} }) {
  const { braid: BRAID, wash: WASH, trail: TRAIL, siteRoom: SITE_ROOM, trailSeed, far } = { ...LAND_TRAILS, ...shape };
  let washD = null, // metres to the nearest dry stream bed
    trackD = null, // metres to the nearest herd trail
    cover = null; // two bytes a cell, for the caller's cover to fill
  const sites = [], // the scene grounds the washes, trails and thorn keep off
    paths = { washes: [], trails: [] }; // the dry stream beds and herd trails as lines

  // A herd does not keep to one line: beside a trail run two more, swinging away from it and meeting it again at both ends.
  function braids(points, seed) {
    const strands = [points];
    for (let strand = 1; strand <= 2; strand++)
      strands.push(
        points.map(([x, z], i) => {
          const a = points[Math.max(0, i - 1)],
            b = points[Math.min(points.length - 1, i + 1)],
            len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const swing = (noise(i * 0.83, strand * 3.1, seed) - 0.5) * 2 * BRAID * Math.sin((i / (points.length - 1)) * Math.PI);
          return [x - ((b[1] - a[1]) / len) * swing, z + ((b[0] - a[0]) / len) * swing];
        }),
      );
    return strands;
  }

  // How far a point of the plain is from the nearest ground a scene is played on, in metres.
  function siteDistance(x, z) {
    let nearest = Infinity;
    for (const p of sites) nearest = Math.min(nearest, Math.hypot(x - p[0], z - p[1]));
    return nearest;
  }
  const clear = (x, z) => siteDistance(x, z) > SITE_ROOM;

  /**
   * Lays the washes and trails out and allocates the grids.
   *
   * @param {object} plain
   * @param {number[][][]} plain.washes - Each dry stream bed as `[x, z]` points.
   * @param {number[][][]} plain.trails - Each herd trail as `[x, z]` points; beside each two more are braided.
   * @param {number[][]} plain.sites - The scene grounds of the plain, which its washes, trails and thorn keep off.
   * @param {number} plain.gridLength - The cells of the ground's grid, one distance and two bytes of cover to each.
   */
  function plan({ washes, trails, sites: grounds, gridLength }) {
    washD = new Float32Array(gridLength).fill(far);
    trackD = new Float32Array(gridLength).fill(far);
    cover = new Uint8Array(gridLength * 2);
    sites.push(...grounds);
    for (const points of washes) {
      const path = spacedCurve(points, WASH.spacing);
      paths.washes.push(path);
      stamp(path, WASH.radius, washD);
    }
    for (const [index, points] of trails.entries())
      for (const strand of braids(points, trailSeed + index)) {
        const path = spacedCurve(strand, TRAIL.spacing);
        paths.trails.push(path);
        stamp(path, TRAIL.radius, trackD);
      }
  }
  // The grids are let go once what the grass needs of them is kept.
  function forget() {
    washD = trackD = cover = null;
  }

  function rasterizeMarks({ bounds, road, river, shape: markShape } = {}) {
    return rasterizeTrailMarks({ paths, bounds, road, river, siteDistance, siteRoom: SITE_ROOM, shape: markShape });
  }

  return {
    siteRoom: SITE_ROOM,
    paths,
    plan,
    forget,
    siteDistance,
    clear,
    rasterizeMarks,
    washDistance: () => washD,
    trailDistance: () => trackD,
    cover: () => cover,
  };
}
