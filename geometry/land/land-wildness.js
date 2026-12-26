/**
 * How wild each point of a land's grid is: how far it lies from what people built and laid out (towns and landmarks, the
 * grounds its scenes are played on, roads, the channels of streams, farmland, water, the land's own edge). What wears or
 * roughens the ground reads it: erosion (`erosion.js`) and the relief near the eye (`land-near-relief.js`) each touch
 * only what it leaves wild, each with its own reach.
 *
 * ```js
 * const stride = 65,
 *   far = new Float32Array(stride * stride).fill(400),
 *   wild = wildness({
 *     grid: { x0: 0, z0: 0, spacing: 10, stride, rows: stride },
 *     ...{ heights: new Float32Array(stride * stride).fill(20), waterLevel: 0, roadDistance: far, riverDistance: far },
 *     ...{
 *       clear: { places: 40, sites: 20 },
 *       reach: { above: [1, 6], road: [8, 60], river: [6, 40], place: [20, 90], site: [10, 50], edge: [0, 40] },
 *     },
 *   });
 * ```
 *
 * @level part
 * @need how far each place lies from what people built, for what wears or roughens the ground
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';

/**
 * The distances over which the ground turns wild, each as [not wild at all, wholly wild], in metres.
 * @typedef {object} WildReach
 * @property {[number, number]} above - Over the water's level.
 * @property {[number, number]} road - From a road.
 * @property {[number, number]} river - From a stream's middle.
 * @property {[number, number]} place - From a town or landmark.
 * @property {[number, number]} site - From a scene's ground.
 * @property {[number, number]} edge - From the land's edge.
 * @property {number} [clear] - How far round the `clear` rectangle none is wild.
 */

/**
 * Work out a land's wildness.
 * @param {object} land
 * @param {import('./grid-sample.js').GridFrame} land.grid - The grid's frame (square: `stride` points each way, an odd number).
 * @param {ArrayLike<number>} land.heights - One height to a grid point.
 * @param {number} land.waterLevel - The level of the land's water.
 * @param {ArrayLike<number>} land.roadDistance - Metres from each point to the nearest road.
 * @param {ArrayLike<number>} land.riverDistance - Metres from each point to the nearest stream's middle.
 * @param {(x: number, z: number) => number} [land.open] - How open a place is to the wild for reasons that change only
 * over tens of metres (clear of a city, back from a lake), 0 to 1. Asked on a coarser grid and read between its points.
 * @param {{ x: number, z: number }[]} [land.places] - Towns and landmarks.
 * @param {[number, number][]} [land.sites] - The grounds scenes are played on, as [x, z].
 * @param {{ x: number, z: number, w: number, d: number }} [land.clear] - A rectangle (its corner and size) none of which is wild: farmland.
 * @param {WildReach} land.reach - The distances over which the ground turns wild.
 * @param {number} [land.coarse=2] - Grid points to a point of the coarser grid the slow terms are worked out on.
 * @returns {Float32Array} One number to a grid point, 0 (tame) to 1 (wild).
 */
export function wildness({
  grid,
  heights,
  waterLevel,
  roadDistance,
  riverDistance,
  open = () => 1,
  places = [],
  sites = [],
  clear,
  reach,
  coarse = 2,
}) {
  const { x0, z0, spacing, stride } = grid,
    last = stride - 1,
    x1 = x0 + last * spacing,
    z1 = z0 + last * spacing,
    coarseStride = last / coarse + 1,
    mask = new Float32Array(stride * stride),
    far = farTerms(grid, coarse, coarseStride, open, places, sites, reach);
  for (let j = 0; j <= last; j++)
    for (let i = 0; i <= last; i++) {
      const k = j * stride + i,
        x = x0 + i * spacing,
        z = z0 + j * spacing;
      const most =
        sstep(reach.above[0], reach.above[1], heights[k] - waterLevel) *
        sstep(reach.road[0], reach.road[1], roadDistance[k]) *
        sstep(reach.river[0], reach.river[1], riverDistance[k]) *
        sstep(reach.edge[0], reach.edge[1], Math.min(x - x0, x1 - x, z - z0, z1 - z));
      if (most <= 0) continue;
      if (
        clear &&
        x > clear.x - reach.clear &&
        x < clear.x + clear.w + reach.clear &&
        z > clear.z - reach.clear &&
        z < clear.z + clear.d + reach.clear
      )
        continue;
      const ci = Math.min((i / coarse) | 0, coarseStride - 2),
        cj = Math.min((j / coarse) | 0, coarseStride - 2),
        u = i / coarse - ci,
        v = j / coarse - cj,
        c = cj * coarseStride + ci;
      mask[k] =
        most *
        (far[c] * (1 - u) * (1 - v) + far[c + 1] * u * (1 - v) + far[c + coarseStride] * (1 - u) * v + far[c + coarseStride + 1] * u * v);
    }
  return mask;
}

// The slow terms on the coarse grid: open to the wild, and clear of the places and of the scenes' grounds.
function farTerms(grid, coarse, coarseStride, open, places, sites, reach) {
  const far = new Float32Array(coarseStride * coarseStride),
    placeFar = reach.place[1] ** 2, // squared distances past which a place or a scene's ground no longer tames the ground
    siteFar = reach.site[1] ** 2;
  for (let coarseRow = 0; coarseRow < coarseStride; coarseRow++)
    for (let coarseColumn = 0; coarseColumn < coarseStride; coarseColumn++) {
      const x = grid.x0 + coarseColumn * coarse * grid.spacing,
        z = grid.z0 + coarseRow * coarse * grid.spacing;
      let m = open(x, z);
      for (let p = 0; p < places.length && m > 0; p++) {
        const d2 = (x - places[p].x) ** 2 + (z - places[p].z) ** 2;
        if (d2 < placeFar) m *= sstep(reach.place[0], reach.place[1], Math.sqrt(d2));
      }
      for (let s = 0; s < sites.length && m > 0; s++) {
        const d2 = (x - sites[s][0]) ** 2 + (z - sites[s][1]) ** 2;
        if (d2 < siteFar) m *= sstep(reach.site[0], reach.site[1], Math.sqrt(d2));
      }
      far[coarseRow * coarseStride + coarseColumn] = m;
    }
  return far;
}

/**
 * A wildness as the bytes a land keeps with its heights.
 * @param {Float32Array} wild - {@link wildness}'s result.
 * @returns {Uint8Array} Each number as 0 to 255.
 */
export function wildnessBytes(wild) {
  const mask = new Uint8Array(wild.length);
  for (let k = 0; k < wild.length; k++) mask[k] = Math.round(wild[k] * 255);
  return mask;
}
