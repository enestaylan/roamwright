/**
 * Beds of shrubs as rows of numbers, the way a worker sends them and `createPlantBeds` stands them (eight a plant: x, y, z, size, turn and three of shade): read plant by plant for whoever has to go
 * round them, and trim their crowns around seats and street fittings.
 *
 * ```js
 * import { trimBeds, plantsOfBed } from 'roamwright/geometry/plants/bed-rows.js';
 *
 * const bed = { names: ['thicket'], rows: Float32Array.of(1.2, 0, 0, 1.6, 0, 1, 1, 1) };
 * const [kept] = trimBeds([bed], [{ x: 0, z: 0, r: 0.9 }]);
 * plantsOfBed(kept); // the crown reaches the seat at x = 0.9
 * ```
 *
 * @level whole
 * @need shrubs that leave room for seats, posts and street fittings
 * @module
 */
import { PointBuckets } from '../ground/point-buckets.js';
import { SHRUBS } from './shrub-kinds.js';

const NUMBERS = 8, // of each plant
  CELL = 6; // metres across a square of the index

/**
 * @param {{ names: string[], rows: Float32Array }} bed A bed of one kind.
 * @returns {{ name: string, x: number, z: number, size: number, turn: number }[]} Its plants, for instance for `blocksOfPlants`.
 */
export const plantsOfBed = ({ names: [name], rows }) =>
  Array.from({ length: rows.length / NUMBERS }, (_, i) => {
    const [x, , z, size, turn] = rows.subarray(i * NUMBERS);
    return { name, x, z, size, turn };
  });

// The closest point can be on a face or a corner. Find the largest scale that leaves the circle outside both.
function hedgeSize(x, z, wide, deep, radius, size) {
  const clear = scale => Math.hypot(Math.max(0, x - wide * scale), Math.max(0, z - deep * scale)) >= radius;
  if (clear(size)) return size;
  let lo = 0,
    hi = size;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (clear(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

function trimBed(bed, places, least, kinds) {
  const { names, rows } = bed,
    kind = kinds[names[0]];
  if (!kind?.crown) return bed;
  const [wide, , deep] = kind.crown,
    hedge = kind.build === 'box',
    reach = hedge ? Math.hypot(wide, deep) : Math.max(wide, deep);
  let cut,
    used = 0;
  for (let i = 0; i < rows.length; i += NUMBERS) {
    const x = rows[i],
      z = rows[i + 2],
      turn = rows[i + 4],
      own = rows[i + 3];
    let size = own;
    places.some(
      x,
      z,
      own * reach,
      place => {
        const dx = place.x - x,
          dz = place.z - z,
          distance = Math.hypot(dx, dz);
        if (distance >= place.r + size * reach) return false;
        if (hedge) {
          const cos = Math.cos(turn),
            sin = Math.sin(turn);
          size = hedgeSize(Math.abs(dx * cos - dz * sin), Math.abs(dx * sin + dz * cos), wide, deep, place.r, size);
        } else size = (distance - place.r) / reach;
        return size < least;
      },
      true,
    );
    // Keep all original bytes until the first cut. Uproot only what cannot fit even as a stump.
    if (size < own && !cut) cut = rows.slice();
    if (size < own && size < least) continue;
    if (cut) {
      if (used !== i) cut.copyWithin(used, i, i + NUMBERS);
      cut[used + 3] = size;
    }
    used += NUMBERS;
  }
  return cut ? { ...bed, rows: used === cut.length ? cut : cut.slice(0, used) } : bed;
}

/**
 * Trim once after all planting, before making the obstacles for walkers. A long hedge clears the circle by its turned sides
 * and ends, a rounded shrub by its broadest radius. Herbs and beds that need no cut pass through unchanged.
 * @param {{ names: string[], rows: Float32Array }[]} beds The beds, each of one kind.
 * @param {{ x: number, z: number, r: number }[]} clear Circles to leave clear, in metres.
 * @param {object} [o]
 * @param {number} [o.least=0.2] Smallest scale to keep after a cut. A root inside a circle is lifted.
 * @param {Record<string, { crown: number[], build?: string }>} [o.kinds=SHRUBS] The shrub dimensions by name.
 * @returns {{ names: string[], rows: Float32Array }[]} The same beds in order, with no change to the input.
 */
export function trimBeds(beds, clear, { least = 0.2, kinds = SHRUBS } = {}) {
  const places = new PointBuckets(clear, CELL, place => place.r);
  return beds.map(bed => trimBed(bed, places, least, kinds));
}
