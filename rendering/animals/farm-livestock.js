/**
 * Beasts of the cattle kind as still geometries in their poses, standing, grazing or fallen, near and far, for a yoked team, a carcass or a picture
 * (living herds are motion/herds/pen-flocks.js and rendering/animals/crowd-herd.js): cast by a pool's workers, or over the page's frames where no pool is
 * given, never while a frame waits. A land that knows what its farms want orders them while it loads (`castFarmBeasts`); whatever else is asked for is cast when it is asked for.
 *
 * ```js
 * const livestock = createLivestockCache();
 * const cow = await livestock.cattleGeometry(true, 0, 'cow'); // grazing, seen from far
 * ```
 *
 * @level whole
 * @need a yoked ox, a grazing cow or a dead sheep that stays as it is
 * @module
 */

import { geometryOf as defaultGeometryOf } from '../../geometry/meshes/geometry-view.js';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { castWork } from './animal-cattle-cast.js';
import { overFrames } from '../../runtime/frames/in-steps.js';

/** What a farm orders ahead if it is not told otherwise, `[grazing, lod]` pairs by build: a standing ox at full near detail (lod 2), for plough teams and carts. */
export const DEFAULT_LIVESTOCK_CASTS = Object.freeze({
  ox: Object.freeze([Object.freeze([false, 2])]),
});

const castKey = (build, grazing, lod, fallen = false) => `${build}:${grazing}:${lod}:${fallen}`;

/**
 * Creates a page's source of posed farm livestock.
 *
 * @param {object} [options]
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.animals=NO_ANIMAL_OPTIONS] The world's builds, for the page's own casting.
 * @param {Record<string, ReadonlyArray<readonly [boolean, number, boolean?]>>} [options.casts=DEFAULT_LIVESTOCK_CASTS] What `castFarmBeasts` orders: a
 *   build's `[grazing, lod]` pairs by its name (`lod`: 0 far, 1 middle, 2 full near).
 * @param {(job: string, spec: { build: string, casts: ReadonlyArray<readonly [boolean, number, boolean?]> }) => Promise<object[]>} [options.run] A worker
 *   pool's `run`, answering with the arrays of each cast by attribute name; without one the page casts them over its frames.
 * @param {string} [options.job='farm beasts'] The job's name.
 * @param {(arrays: object) => import('three').BufferGeometry} [options.geometryOf] Makes a geometry of a cast's arrays.
 * @returns {{
 *   castFarmBeasts: () => void,
 *   cattleGeometry: (grazing: boolean, lod?: number, build?: string, fallen?: boolean) => Promise<import('three').BufferGeometry>,
 *   clear: () => void,
 * }}
 */
export function createLivestockCache({
  animals = NO_ANIMAL_OPTIONS,
  casts = DEFAULT_LIVESTOCK_CASTS,
  run = (_job, spec) => overFrames(castWork(spec, animals)),
  job = 'farm beasts',
  geometryOf = defaultGeometryOf,
} = {}) {
  const ordered = new Map(); // a cast's key -> the promise of its geometry

  const order = (build, casts) => {
    const made = run(job, { build, casts });
    casts.forEach((cast, i) => {
      const geometry = made.then(list => geometryOf(list[i]));
      geometry.catch(() => {}); // whoever takes it hears of it
      ordered.set(castKey(build, ...cast), geometry);
    });
  };

  /**
   * A beast facing +z on y = 0, the taker's own: one that was ordered ahead, or cast now.
   *
   * @param {boolean} grazing Its head down at the grass, or up.
   * @param {number} [lod=2] Level of detail: 0 far, 1 middle, 2 full near.
   * @param {string} [build='cow'] Its build (`'cow'`, `'ox'`, `'sheep'`, or a world's own).
   * @param {boolean} [fallen=false] Dead, to be laid on its left side by whoever places it.
   * @returns {Promise<import('three').BufferGeometry>}
   */
  function cattleGeometry(grazing, lod = 2, build = 'cow', fallen = false) {
    const key = castKey(build, grazing, lod, fallen);
    if (!ordered.has(key)) order(build, [[grazing, lod, fallen]]);
    const geometry = ordered.get(key);
    ordered.delete(key);
    return geometry;
  }

  /** Orders every cast in `casts`, for a land to call while it loads and the rest of it is built. */
  function castFarmBeasts() {
    for (const [build, list] of Object.entries(casts)) order(build, list);
  }

  return { castFarmBeasts, cattleGeometry, clear: () => ordered.clear() };
}
