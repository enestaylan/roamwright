/**
 * Beds of shrubs as rows of numbers, the way a worker sends them and `createPlantBeds` stands them (eight a plant: x, y, z, size, turn and three of shade): read plant by plant for whoever has to go
 * round them, and cut back beside a bench as a gardener does, so that nobody sits in the leaves.
 *
 * ```js
 * import { cutBySeats, plantsOfBed } from 'roamwright/geometry/plants/bed-rows.js';
 *
 * const bed = { names: ['thicket'], rows: Float32Array.of(1.2, 0, 0, 1.6, 0, 1, 1, 1) };
 * const kept = cutBySeats(bed, [{ x: 0, z: 0 }]);
 * plantsOfBed(kept); // [{ name: 'thicket', x: 1.2, z: 0, size: 0.33, turn: 0 }]
 * ```
 *
 * @level whole
 * @need shrubs beside a bench that leave room for whoever sits there
 * @module
 */
import { SHRUBS } from './shrub-kinds.js';

const NUMBERS = 8, // of each plant
  LEAST = 0.2, // of a shrub's size: what is cut down to its stump
  FAR = 6; // metres from a bench beyond which no shrub reaches it

/**
 * @param {{ names: string[], rows: Float32Array }} bed A bed of one kind.
 * @returns {{ name: string, x: number, z: number, size: number, turn: number }[]} Its plants, for instance for `blocksOfPlants`.
 */
export const plantsOfBed = ({ names: [name], rows }) =>
  Array.from({ length: rows.length / NUMBERS }, (_, i) => {
    const [x, , z, size, turn] = rows.subarray(i * NUMBERS);
    return { name, x, z, size, turn };
  });

/**
 * @param {{ names: string[], rows: Float32Array }} bed A bed of one kind (`SHRUBS`); one of herbs, which have no crown, is given back as it is.
 * @param {{ x: number, z: number }[]} seats The middles of the benches.
 * @param {object} [o] @param {number} [o.lap=0.9] Metres about a middle which knees and elbows take.
 * @returns {{ names: string[], rows: Float32Array }} The bed with every shrub that reached into a seat cut back.
 */
export function cutBySeats({ names, rows }, seats, { lap = 0.9 } = {}) {
  const crown = SHRUBS[names[0]]?.crown;
  if (!crown) return { names, rows };
  const reach = (crown[0] + crown[2]) / 2,
    cut = Float32Array.from(rows);
  for (let i = 0; i < cut.length; i += NUMBERS)
    for (const { x, z } of seats) {
      const [dx, dz] = [cut[i] - x, cut[i + 2] - z];
      if (Math.abs(dx) > FAR || Math.abs(dz) > FAR) continue;
      cut[i + 3] = Math.min(cut[i + 3], Math.max(LEAST, (Math.hypot(dx, dz) - lap) / reach));
    }
  return { names, rows: cut };
}
