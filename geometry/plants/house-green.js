/**
 * All the green about a house from rows of data: hedges along lines, thujas, bushes and clipped shrubs one by one, with what of them stands in one's way. Worker-safe.
 *
 * ```js
 * import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
 * import { plantOut } from 'roamwright/geometry/plants/house-green.js';
 *
 * const list = createPlantList();
 * const solids = plantOut(list, [
 *   { hedge: [[0, 0], [8, 0], [9, 5]], wide: 0.8, tall: 1.7, leaf: 0x38492a },
 *   { shrub: 'thuja', leaf: 0x5a6a35, places: [[-2, 1, 1.1, 2.6]] },
 * ]);
 * solids.length; // three: the two lengths of the hedge and the thuja
 * ```
 *
 * @level place
 * @need hedges and shrubs round a house from rows of data
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';
import { AS_GROWN, hedgeAlong } from './plant-ways.js';
import { SHRUBS } from './shrub-kinds.js';

/**
 * Plants all that is told of the green about a house: hedges along lines, and shrubs one by one.
 *
 * @param {(name: string, tone: number[], matrix: import('three').Matrix4) => void} plant - Takes each plant.
 * @param {({ hedge: number[][], wide?: number, tall?: number, leaf?: number } | { shrub: string, leaf?: number, places: number[][] })[]} rows - A `hedge` is a line of
 *   `[x, z]` points, 0.8 m broad and 1.2 m tall unless told; a `shrub` one of `SHRUBS` (`shrub-kinds.js`) at `[x, z, wide, tall, turn = 0]`, metres and radians. `leaf` is the sRGB
 *   colour of its leaves, for the kinds whose place gives them theirs (`clipped`, `bush`, `thuja`).
 * @param {{ ground?: (x: number, z: number) => number }} [o] - `ground` is the height under a point.
 * @returns {{ points: number[][], y0: number, y1: number }[]} What stands in the way of whoever walks there, for `addHouses`.
 */
export function plantOut(plant, rows, { ground = () => 0 } = {}) {
  const solid = (points, tall) => {
    const heights = points.map(([x, z]) => ground(x, z));
    return { points, y0: Math.min(...heights) - 0.2, y1: Math.max(...heights) + tall };
  };
  return rows.flatMap(({ hedge, shrub, leaf, places, wide = 0.8, tall = 1.2 }) => {
    const tones = leaf === undefined ? [AS_GROWN] : [0.94, 1.06, 1].map(share => dim(C(leaf), share));
    if (hedge)
      return hedge.slice(1).map((to, i) => {
        const from = hedge[i],
          long = Math.hypot(to[0] - from[0], to[1] - from[1]),
          [ax, az] = [((to[0] - from[0]) / long) * (wide / 2), ((to[1] - from[1]) / long) * (wide / 2)];
        // each length goes on half its breadth past a corner, so that the two meet there
        hedgeAlong(plant, [from[0] - ax / 2, from[1] - az / 2], [to[0] + ax / 2, to[1] + az / 2], { ground, tones, wide, tall });
        return solid([[from[0] - az, from[1] + ax], [to[0] - az, to[1] + ax], [to[0] + az, to[1] - ax], [from[0] + az, from[1] - ax]], tall); // prettier-ignore
      });
    const own = SHRUBS[shrub];
    if (!own) throw new RangeError(`plantOut: there is no shrub "${shrub}". It is one of ${Object.keys(SHRUBS).join(', ')}.`);
    return places.map(([x, z, across, high, turn = 0], i) => {
      const size = across / (own.crown[0] * 2);
      plant(shrub, tones[i % tones.length], TRS(x, ground(x, z) - 0.03, z, size, high / own.crown[1], size, turn));
      const corners = Array.from({ length: 8 }, (_, k) => [x + Math.cos((k * TAU) / 8) * across * 0.4, z - Math.sin((k * TAU) / 8) * across * 0.4]); // prettier-ignore
      return solid(corners, high);
    });
  });
}
