/**
 * The land under a quarter of a town of today, for a world: how high its streets lie, the bed of its river, how far a visitor gets, and what the
 * world's map draws of it. The streets, the river and its banks are drawn by others; this only says where they are. Worker-safe.
 *
 * ```js
 * const quarter = planQuarter({ seed: 7 }),
 *   land = quarterLand({ quarter, river: { wide: 120 } }); // the `land` of `createWorld`: `land: () => land`
 * land.groundAt(0, 60); // under water
 * ```
 *
 * @level place
 * @need the ground, the bounds and the map of a quarter of a town of today
 * @module
 */
import { quarterBounds } from './city-skyline.js';

const BED = 3; // metres of water in the river
const BESIDE = 40; // metres past the quarter's last streets, and past the river, that a visitor gets
const ROUND = 160; // metres round a visitor that the small map shows; the sheet goes on as far past the last of them, so that it is never left
const HAZE = 60; // metres short of the last houses that the haze closes, so that nobody sees the town end

/**
 * @param {object} options
 * @param {ReturnType<typeof import('./city-quarter.js').planQuarter>} options.quarter The quarter, with a quay on its river.
 * @param {{ wide?: number, level?: number } | null} [options.river] How broad the river is and how high it stands against the streets, metres, as
 *   `createCityRiver` has them; `null` for a quay on dry land.
 * @param {object[]} [options.beyond=[]] The houses round the quarter (`skylineHouses`): the map shows them too.
 * @param {number} [options.beside=40] How far past its last streets, and past the river, one gets, metres.
 * @returns {object} What `createWorld` takes for a land that others draw: `groundAt`, `seaLevel`, `size`, `bound`, `extent`, `roads`, and `map`, the
 *   streets and houses for the world's map; also `bounds` (`quarterBounds`).
 */
export function quarterLand({ quarter, river = {}, beyond = [], beside = BESIDE }) {
  const { plan, heightAt, houses, landmarks } = quarter,
    bounds = quarterBounds(plan),
    { x0, x1, back, edge } = bounds,
    { wide = 190, level = -4.2 } = river ?? { wide: 0, level: null },
    front = edge + wide + (river ? beside : 0),
    extent = { cx: (x0 + x1) / 2, cz: (back + front) / 2, bx: (x1 - x0) / 2 + beside, bz: (front - back) / 2 },
    shown = (Math.max(extent.bx, extent.bz) + ROUND) * 2,
    farthest = Math.max(
      0,
      ...beyond.flatMap(({ footprint }) => footprint.map(([x, z]) => Math.max(Math.abs(x - extent.cx), Math.abs(z - extent.cz)))),
    ),
    inRiver = z => !!river && z > edge && z < edge + wide;
  return {
    bounds,
    groundAt: (x, z) => (inRiver(z) ? level - BED : heightAt(x, z)),
    seaLevel: level,
    size: Math.max(shown, (farthest - HAZE) * 2),
    bound: Math.max(extent.bx, extent.bz),
    extent,
    roads: [],
    map: {
      ...{ reach: ROUND, size: shown, x0: extent.cx - shown / 2, z0: extent.cz - shown / 2 },
      middle: { x: extent.cx, z: (back + edge) / 2 },
      streets: plan.legs.map(({ way, half }) => ({ line: way.pts, width: half * 2 })),
      houses: [...houses, ...landmarks, ...beyond].map(({ footprint }) => ({ outline: footprint })),
    },
  };
}
