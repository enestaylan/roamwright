/**
 * Woods, parks and orchards by their outlines, each of its own kinds and as thick as asked: a palace's garden, the cypresses among a city's roofs,
 * an orchard behind a village. Each is a stand of trees of its own (`standWorldTrees`).
 *
 * ```js
 * const groves = standGroves({
 *   parent: worldGroup, camera, groundAt,
 *   groves: [
 *     { points: [[100, 100], [400, 120], [300, 380]], count: 300, kinds: ['cypress', 'broadleaf'], clear: [[250, 200, 30]] },
 *     { points: [[-400, 0], [-200, 0], [-200, 200], [-400, 200]], count: 120, kinds: ['fruitTree'] },
 *   ],
 * });
 * groves.update(seconds); // each frame
 * ```
 *
 * @level place
 * @need a park, a wood or an orchard inside an outline, or trees among a far town's houses
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { standWorldTrees } from './world-trees.js';

/**
 * One of them.
 *
 * @typedef {object} Grove
 * @property {number[][]} points Its outline, `[x, z]`.
 * @property {number} count How many trees.
 * @property {string[]} [kinds] Names of `WORLD_TREES`.
 * @property {number[][]} [clear] Round places without a tree, `[x, z, metres]`.
 * @property {number[][][]} [bare] Outlines within it without a tree.
 */

/**
 * Whether a tree of a grove may stand at a place.
 *
 * @param {Grove} grove Its outline and what is left out of it.
 * @returns {(x: number, z: number) => boolean}
 */
export function groveHolds({ points, clear = [], bare = [] }) {
  return (x, z) =>
    insidePolygon(points, x, z) &&
    clear.every(([east, south, metres]) => Math.hypot(x - east, z - south) > metres) &&
    !bare.some(outline => insidePolygon(outline, x, z));
}

/**
 * Stands them.
 *
 * @param {object} options What `standWorldTrees` takes for all of them (`parent`, `camera`, `groundAt`, `workers`, `seed`), and:
 * @param {Grove[]} options.groves
 * @param {(x: number, z: number) => boolean} [options.clearAt] Whether any tree may stand at a place: dry ground, say.
 * @param {number} [options.seed=0] The next grove has the next one.
 * @returns {{ update: (seconds?: number) => void, follow: (level: { reach?: number }) => void, ready: Promise<number>, places: { x: number, z: number }[] }} `update`, once a
 *   frame; `follow`, for `world.followLevel`, takes a level of quality; `ready`, with how many stand;
 *   `places`, where.
 */
export function standGroves({ groves, clearAt = () => true, seed = 0, ...among }) {
  const stands = groves.map((grove, i) => {
    const [xs, zs] = [0, 1].map(axis => grove.points.map(point => point[axis])),
      [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      holds = groveHolds(grove);
    return standWorldTrees({
      ...among,
      middle: [(west + east) / 2, (north + south) / 2],
      size: Math.max(east - west, south - north),
      count: grove.count,
      ...(grove.kinds && { kinds: grove.kinds }),
      clearAt: (x, z) => clearAt(x, z) && holds(x, z),
      seed: seed + i,
    });
  });
  return {
    update: seconds => stands.forEach(stand => stand.update(seconds)),
    follow: level => stands.forEach(stand => stand.follow(level)),
    ready: Promise.all(stands.map(stand => stand.ready)).then(counts => counts.reduce((sum, count) => sum + count, 0)),
    places: stands.flatMap(stand => stand.places),
  };
}
