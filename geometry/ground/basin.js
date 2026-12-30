/**
 * A basin of water in a ground: of any outline, sunk under the paving or standing over it, with a rim of stone and a floor. It is given as an area for
 * `layGround` and the sheet of water that lies in it, which `createBasinWater` draws. Worker-safe. (`kerbedPool` is a square one of a house's own stones.)
 *
 * ```js
 * import { COPING } from 'roamwright/geometry/builder/city-surface.js';
 * import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
 *
 * const round = basinArea({ points: roundOutline(0, 0, 4), y: 0, rise: 0.45, rim: { width: 0.25, level: true, seed: COPING, nose: 0.009 }, jets: [{ x: 0, z: 0, high: 2.5 }] }), // a fountain one may sit on
 *   long = basinArea({ points: [[-9, 8], [9, 8], [9, 11], [-9, 11]], y: 0, rise: 0, depth: 0.25, rim: { width: 0.3 } }), // a still sheet, level with the paving
 *   deep = basinArea({ points: [[-6, 20], [6, 20], [6, 33], [-6, 33]], y: 0, rise: 0.05, depth: 1.8, full: 0.9, floor: { surface: 'tile', colour: 0x7fc4cf } }); // to swim in
 * // A terrace on one side rises above a basin. Carry it up from the coping in stone, with outlets in the slope.
 * const garden = basinArea({ points: roundOutline(0, 0, 8), y: 0, rim: { bank: { crown: 0.1, bay: 1, mouth: 0.04 } } });
 * // layGround({ areas: [round.area, long.area, deep.area], ... }), createBasinWater({ basins: [round, long, deep] })
 * ```
 *
 * @level part
 * @need a pool or a fountain's basin of any outline in a square, a park or a garden, sunk or raised
 * @module
 */
import { polygonCentre } from '../../math/plane/polygon.js';
import { cleanOutline } from '../../math/plane/polygon-cut.js';

/** What the rim of a basin is that does not say. */
export const BASIN_RIM = Object.freeze({ width: 0.4, surface: 'granite', colour: 0x9c9890, wear: 0.4 });
/** What the water stands over, under the rim, where the basin tells nothing else: bare grey concrete, a little stained. */
export const BASIN_FLOOR = Object.freeze({ surface: 'concrete', colour: 0x7c9296, wear: 0.4 });

/**
 * A round or oval outline.
 *
 * @param {number} x Its middle. @param {number} z
 * @param {number} rx Metres from the middle to its edge along x. @param {number} [rz=rx] Along z.
 * @param {number} [parts] How many straight pieces; as many as look round unless given.
 * @returns {number[][]}
 */
export const roundOutline = (x, z, rx, rz = rx, parts = Math.max(64, Math.min(128, Math.round(Math.max(rx, rz) * 8)))) =>
  Array.from({ length: parts }, (_, i) => {
    const angle = (i / parts) * Math.PI * 2;
    return [x + Math.cos(angle) * rx, z + Math.sin(angle) * rz];
  });

/**
 * @param {object} o
 * @param {number[][]} o.points Its outline over the rim, `[x, z]`.
 * @param {number} o.y The height of the ground round it.
 * @param {number} [o.rise=0.35] How high the rim stands over that, metres; 0 for a sheet level with the paving.
 * @param {number} [o.depth=0.4] From the rim's top to the floor.
 * @param {number} [o.full=0.8] How high the water stands in it, of its depth; 0 for a dry one.
 * @param {{ width?: number, surface?: string, colour?: number, wear?: number, seed?: number, nose?: number, level?: boolean, bank?: import('./area-edges.js').Bank }} [o.rim] Its stone, surface pattern and radius of the rounded lip in metres.
 *   With `level` the lip stays at `y + rise` even beside a raised path. Otherwise it steps up with the ground beside it.
 *   A `bank` also keeps the rim level, except beside higher flat areas where its inner face slopes back to meet them.
 * @param {{ surface?: string, colour?: number, wear?: number, seed?: number }} [o.floor]
 * @param {{ color?: number, clear?: number }} [o.water] Its water's own colour and clearness, where it is not as all the others of the world (`BASIN_WATER`): a pond green with weed, a blue pool.
 * @param {{ x: number, z: number, high?: number, thick?: number, toX?: number, toZ?: number, drops?: number }[]} [o.jets=[]] Jets that rise `high` metres over the water; one with `toX` and `toZ`
 *   leaps to there in an arc; one of so many `drops` is white water that breaks as it rises.
 * @returns {{ area: object, water: { points: number[][], y: number, depth: number, color?: number, clear?: number } | null, jets: object[] }}
 */
export function basinArea({ points, y, rise = 0.35, depth = 0.4, full = 0.8, rim = {}, floor = {}, water = {}, jets = [] }) {
  const outline = cleanOutline(points),
    { width, surface, colour, wear, seed, nose } = { ...BASIN_RIM, ...rim },
    bed = y + rise - depth,
    level = bed + depth * full;
  return {
    area: {
      ...{ points: outline, y: bed, ...BASIN_FLOOR, ...floor },
      edge: {
        width,
        surface,
        colour,
        wear,
        ...(rim.bank && { bank: rim.bank }),
        ...(rim.level || rim.bank ? { y: y + rise } : { rise: y + rise - Math.max(y, bed) }),
        ...(seed !== undefined && { seed }),
        ...(nose && { nose }),
      },
    },
    // it goes in under the rim, so that no line of the floor shows beside it
    water: full > 0 ? { points: outline, y: level, depth: level - bed, centre: polygonCentre(outline), ...water } : null,
    jets: full > 0 ? jets.map(jet => ({ high: 1.5, thick: 0.05, ...jet, y: level })) : [],
  };
}
