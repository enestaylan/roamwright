/**
 * Shrubs and groups of flowers outside buildings, in planting beds that follow the walls.
 *
 * ```js
 * import { gardenBorders } from 'roamwright/geometry/plants/garden-borders.js';
 * const gardens = gardenBorders([{ outline: [[0,0],[21,0],[21,15],[0,15]] }], { isOpen: x => x < 20 });
 * ```
 *
 * @level place
 * @need a border of shrubs and flowering plants against the outside of a house
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { polygonArea, polygonSides } from '../../math/plane/polygon.js';

const BORDER = { every: 1.5, share: 0.8, out: [1, 3.6], size: [0.55, 1.15], blooms: 0.3 };
const LEAVES = [
    [0.075, 0.125, 0.035],
    [0.1, 0.15, 0.045],
  ],
  HEADS = [
    [0.55, 0.03, 0.04],
    [0.7, 0.66, 0.58],
  ];

/**
 * @param {{outline:number[][]}[]} houses Each outline may run either way.
 * @param {object} [options]
 * @param {(house:object) => object | null} [options.border] Return null to skip one, or override spacing in metres (every), planted fraction (share), distance range from wall (out), scale range (size) or flowering fraction (blooms).
 * @param {(x:number,z:number) => boolean} [options.isOpen] Room for a plant.
 * @param {number[][]} [options.leaves] Foliage in linear RGB.
 * @param {number[][]} [options.heads] Flower colours in linear RGB.
 * @param {number} [options.seed=1] Variation by house, side and step.
 * @returns {{ bushes: number[][], blooms: number[][] }} Each row is [x, z, size, turn, r, g, b].
 */
export function gardenBorders(houses, { border = () => BORDER, isOpen = () => true, leaves = LEAVES, heads = HEADS, seed = 1 } = {}) {
  const chance = createHash(seed),
    bushes = [],
    blooms = [];
  houses.forEach((house, number) => {
    const style = border(house);
    if (!style) return;
    const { outline } = house,
      { every, share, out, size, blooms: inBloom } = { ...BORDER, ...style },
      turned = polygonArea(outline) < 0 ? 1 : -1;
    if (!(every > 0)) throw new RangeError('Garden spacing must be positive');
    polygonSides(outline).forEach(({ from: [ax, az], way: [ux, uz], length: long }, side) => {
      for (let step = 0; step < Math.floor(long / every); step++) {
        const own = n => chance(number * 40 + side, step, n);
        // together in groups, with bare stretches between
        if (own(1) > share || chance(number * 40 + side, Math.floor(step / 4), 9) < 0.25) continue;
        const along = (step + 0.2 + 0.6 * own(2)) * every,
          away = (out[0] + (out[1] - out[0]) * own(3) ** 1.6) * turned,
          [x, z] = [ax + ux * along + uz * away, az + uz * along - ux * away];
        if (!isOpen(x, z)) continue;
        const isBloom = chance(number, Math.floor(step / 3), side + 60) < inBloom,
          colours = isBloom ? heads : leaves,
          colour = colours[Math.floor(chance(number, Math.floor(step / 3), isBloom ? 5 : own(4)) * colours.length)];
        (isBloom ? blooms : bushes).push([x, z, size[0] + (size[1] - size[0]) * own(5), own(6) * 6.28, ...colour]);
      }
    });
  });
  return { bushes, blooms };
}
