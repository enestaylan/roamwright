/**
 * A wood among houses and ways: the stands of `standWoods` with the trees kept off walls and kerbs, and the shrubs between them closer in. Worker-safe.
 *
 * ```js
 * import { standWoodsAmong } from 'roamwright/geometry/towns/wood-among-houses.js';
 *
 * const quarter = [[-10, -40], [100, -40], [100, 60], [-10, 60]]; // its outline
 * const { trees, shrubs } = standWoodsAmong({
 *   trees: [{ points: quarter, kinds: { ash: 3, blackPine: 2 }, apart: 5.3, size: [0.5, 1] }],
 *   shrubs: [{ points: quarter, kinds: { bush: 1 }, apart: 3, size: [0.5, 1.2], kept: 0.4 }],
 *   roads: [{ width: 6, line: [[0, 0], [90, 0]] }],
 *   houses: [[[20, 10], [34, 10], [34, 22], [20, 22]]],
 *   isSoft: (x, z) => Math.hypot(x - 60, z - 40) > 9, // a pond: nothing grows in it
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

const DRIVEN = 3.2, // metres of the narrowest way cars go on: over a path a bough may hang
  OVER = 0.9; // metres a low bough may reach in over one

// Moves a tree whose low boughs would hang into a roadway straight away from it, or gives null where there is no room for it.
function clearOfTraffic(tree, reach, legs, isFree) {
  let { x, z } = tree;
  for (const { width, line } of legs) {
    const [[ax, az], [bx, bz]] = line,
      [dx, dz] = [bx - ax, bz - az],
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      [fromX, fromZ] = [x - ax - dx * t, z - az - dz * t],
      away = Math.hypot(fromX, fromZ) || 1,
      short = reach - OVER - (away - width / 2);
    if (short > 0) [x, z] = [x + (fromX / away) * short, z + (fromZ / away) * short];
  }
  if (x === tree.x && z === tree.z) return tree;
  return isFree(x, z) ? { ...tree, x, z } : null;
}

/**
 * Sets out what grows among the houses and ways of a place: a quarter that stands in its wood, a park between streets.
 * @param {object} options
 * @param {ReadonlyArray<object>} options.trees Rows of `STAND_FIELDS`.
 * @param {ReadonlyArray<object>} [options.shrubs=[]] As many again of what stands between the stems.
 * @param {{ width: number, line: number[][] }[]} [options.roads=[]] The ways of the place, paths too. @param {number[][][]} [options.houses=[]] The outlines of its houses.
 * @param {(x: number, z: number) => boolean} [options.isSoft] Whether the ground there bears a plant: no paving, no water.
 * @param {{ x: number, z: number, r: number }[]} [options.things=[]] Lamps, signs, benches, doors: nothing grows nearer than `r` metres.
 * @param {Record<string, number>} [options.boughs={}] For kinds with low boughs how far these reach at size 1, metres: such a tree is moved off a roadway they would hang into.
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
  boughs = {},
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
  const driven = place.roads.filter(({ width }) => width >= DRIVEN),
    isFree = (x, z) => isForTrees(x, z) && isSoft(x, z) && !isByThing(x, z),
    legsBy = (tree, reach) =>
      driven.filter(({ width, line: [[ax, az], [bx, bz]] }) => {
        const far = reach + width / 2;
        return tree.x > Math.min(ax, bx) - far && tree.x < Math.max(ax, bx) + far && tree.z > Math.min(az, bz) - far && tree.z < Math.max(az, bz) + far; // prettier-ignore
      });
  return {
    trees: plants
      .filter(({ stand }) => stand < trees.length)
      .flatMap(tree => {
        const reach = (boughs[tree.kind] ?? 0) * tree.size;
        return (reach > OVER ? clearOfTraffic(tree, reach, legsBy(tree, reach), isFree) : tree) ?? [];
      }),
    shrubs: plants.filter(({ stand }) => stand >= trees.length),
  };
}
