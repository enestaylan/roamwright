/**
 * A wood among houses and ways: the stands of `standWoods` with the trees kept off walls and kerbs, and the shrubs between them closer in. Worker-safe.
 *
 * ```js
 * import { standWoodsAmong } from 'roamwright/geometry/towns/wood-among-houses.js';
 *
 * const { trees, shrubs } = standWoodsAmong({
 *   trees: [{ points: quarter, kinds: { ash: 3, blackPine: 2 }, apart: 5.3, size: [0.5, 1] }],
 *   shrubs: [{ points: quarter, kinds: { bush: 1 }, apart: 3, size: [0.5, 1.2], kept: 0.4 }],
 *   roads: [{ width: 6, line: [[0, 0], [90, 0]] }],
 *   houses: [[[20, 10], [34, 10], [34, 22], [20, 22]]],
 *   isSoft: (x, z) => land.surfaceAt(x, z) === 'grass',
 * });
 * ```
 *
 * @level part
 * @need the trees and shrubs of a quarter that stands in a wood, or of a park between streets
 * @module
 */
import { PointBuckets } from '../ground/point-buckets.js';
import { standWoods } from '../plants/wood-stands.js';
import { clearGround } from './clear-ground.js';

/** How far a stem and a shrub keep from a way's edge (`verge`) and from a wall (`apart`), metres. */
export const KEPT_CLEAR = Object.freeze({
  trees: Object.freeze({ verge: 1.1, apart: 2.3 }),
  shrubs: Object.freeze({ verge: 0.5, apart: 0.8 }),
});

/**
 * Sets out what grows among the houses and ways of a place: a quarter that stands in its wood, a park between streets.
 * @param {object} options
 * @param {ReadonlyArray<object>} options.trees Rows of `STAND_FIELDS`.
 * @param {ReadonlyArray<object>} [options.shrubs=[]] As many again of what stands between the stems.
 * @param {{ width: number, line: number[][] }[]} [options.roads=[]] The ways of the place, paths too. @param {number[][][]} [options.houses=[]] The outlines of its houses.
 * @param {(x: number, z: number) => boolean} [options.isSoft] Whether the ground there bears a plant: no paving, no water.
 * @param {{ x: number, z: number, r: number }[]} [options.things=[]] Lamps, signs, benches, doors: nothing grows nearer than `r` metres.
 * @param {typeof KEPT_CLEAR} [options.clear=KEPT_CLEAR] @param {number} [options.seed=1]
 * @returns {{ trees: object[], shrubs: object[] }} As `standWoods` gives them.
 */
export function standWoodsAmong({
  trees,
  shrubs = [],
  roads = [],
  houses = [],
  isSoft = () => true,
  things = [],
  clear = KEPT_CLEAR,
  seed = 1,
}) {
  const [xs, zs] = [0, 1].map(axis => [...trees, ...shrubs].flatMap(({ points }) => points.map(point => point[axis]))),
    [x0, x1, z0, z1] = [Math.min(...xs) - 20, Math.max(...xs) + 20, Math.min(...zs) - 20, Math.max(...zs) + 20],
    isBy = points =>
      Math.min(...points.map(([x]) => x)) < x1 &&
      Math.max(...points.map(([x]) => x)) > x0 &&
      Math.min(...points.map(([, z]) => z)) < z1 &&
      Math.max(...points.map(([, z]) => z)) > z0,
    place = {
      roads: roads
        .flatMap(({ line, width }) => line.slice(1).map((to, i) => ({ width, line: [line[i], to] })))
        .filter(({ line }) => isBy(line)),
      houses: houses.filter(isBy).map(footprint => ({ footprint })),
    },
    isForTrees = clearGround({ ...place, ...clear.trees }),
    isForShrubs = clearGround({ ...place, ...clear.shrubs }),
    stood = new PointBuckets(things, 8, ({ r }) => r),
    isByThing = (x, z) => stood.some(x, z, 0, one => Math.hypot(one.x - x, one.z - z) < one.r, true),
    plants = standWoods([...trees, ...shrubs.map(row => ({ ...row, clear: 0 }))], {
      seed,
      isOpen: (x, z, room) => (room ? isForTrees : isForShrubs)(x, z) && isSoft(x, z) && !isByThing(x, z),
    });
  return { trees: plants.filter(({ stand }) => stand < trees.length), shrubs: plants.filter(({ stand }) => stand >= trees.length) };
}
