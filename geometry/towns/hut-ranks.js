/**
 * Huts in ranks with lanes between them, as a camp of slaves, miners or soldiers is laid out by whoever orders it and built by whoever must
 * live there: none quite in line, none quite the size of the next, and here and there one missing. Worker-safe: it needs no Three.js.
 *
 * ```js
 * import { hutRanks } from 'roamwright/geometry/towns/hut-ranks.js';
 *
 * const huts = hutRanks({ x: -40, z: -30, ranks: 6, columns: 9, apart: [9, 13] }, { clear: (x, z) => Math.hypot(x, z) > 12 });
 * // each { x, z, wide, deep, high, turn, rank, column, roll }
 * ```
 *
 * @level place
 * @need a camp of huts in rows with lanes between, for slaves, miners or soldiers
 * @module
 */
import { createHash } from '../../math/numbers/random.js';

const latticeHash = createHash(1);

/**
 * @typedef {object} HutRanks
 * @property {number} x Where the first hut of the first rank stands, metres.
 * @property {number} z
 * @property {number} ranks How many ranks, one behind another along z.
 * @property {number} columns How many huts in a rank, along x.
 * @property {[number, number]} [apart=[9, 13]] Metres from hut to hut along a rank, and from rank to rank.
 * @property {{ after: number, x: number }} [lane] A wide lane across the ranks: the huts of the columns from `after` on begin again at `x`.
 * @property {number} [ragged=0.8] How far at the most a hut stands out of its rank, metres.
 * @property {number} [gaps=0.07] The share of the places that stand empty.
 * @property {[number, number]} [wide=[5, 7.2]] The narrowest and the widest, metres.
 * @property {[number, number]} [deep=[4, 5.4]]
 * @property {[number, number]} [high=[2.3, 3]] To the eaves.
 * @property {boolean} [facing=true] Whether every other rank is turned about, so that two face each other over a lane.
 * @property {number} [seed=1]
 */

/**
 * Lays them out.
 * @param {HutRanks} plan
 * @param {object} [o]
 * @param {(x: number, z: number) => boolean} [o.clear] Whether a hut may stand at a place.
 * @param {(i: number, j: number, seed: number) => number} [o.hash] A seeded hash of whole numbers to [0, 1): the world's own, where it has one.
 * @returns {{ x: number, z: number, wide: number, deep: number, high: number, turn: number, rank: number, column: number, roll: number }[]}
 *   Metres and radians; `roll`, 0 to 1, is each one's own number, for what it is built of.
 */
export function hutRanks(plan, { clear = () => true, hash = latticeHash } = {}) {
  const { ranks, columns, apart = [9, 13], lane, ragged = 0.8, gaps = 0.07, facing = true, seed = 1 } = plan,
    { wide = [5, 7.2], deep = [4, 5.4], high = [2.3, 3] } = plan,
    within = ([least, most], share) => least + share * (most - least),
    huts = [];
  for (let rank = 0; rank < ranks; rank++)
    for (let column = 0; column < columns; column++) {
      const past = lane && column >= lane.after,
        x = past ? lane.x + (column - lane.after) * apart[0] : plan.x + column * apart[0],
        z = plan.z + rank * apart[1] + (hash(rank, column, seed) - 0.5) * 2 * ragged;
      if (hash(rank, column, seed + 1) < gaps || !clear(x, z)) continue;
      huts.push({
        ...{ x, z, rank, column },
        wide: within(wide, hash(rank, column, seed + 2)),
        deep: within(deep, hash(column, rank, seed + 3)),
        high: within(high, hash(rank, column, seed + 4)),
        turn: facing && rank % 2 ? Math.PI : 0,
        roll: hash(rank, column, seed + 6),
      });
    }
  return huts;
}
