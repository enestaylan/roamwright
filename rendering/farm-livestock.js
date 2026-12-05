/**
 * Worker-backed geometry cache for static posed farm livestock (cattle, oxen, sheep): pre-casts
 * standing and grazing near/far geometries on background workers while a land loads, hands each
 * pre-built geometry out once when consumed, and falls back synchronously to `castCattle`.
 * @module
 */

import { geometryOf as defaultGeometryOf } from '../geometry/builder.js';
import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { castCattle } from '../motion/animal-cattle-cast.js';

const BOTH = Object.freeze([
  Object.freeze([true, false]),
  Object.freeze([true, true]),
  Object.freeze([false, false]),
  Object.freeze([false, true]),
]);

/**
 * Default farm livestock cast plan per animal build: `[grazing, far]` pairs for cows and sheep
 * (both head poses and both LOD skins) plus a standing near ox for plough teams and carts.
 */
export const DEFAULT_LIVESTOCK_CASTS = Object.freeze({
  cow: BOTH,
  sheep: BOTH,
  ox: Object.freeze([Object.freeze([false, false])]),
});

const castKey = (build, grazing, far) => `${build}:${grazing}:${far}`;

/**
 * Creates a page-scoped cache for pre-cast farm livestock geometries backed by an optional worker
 * pool, with synchronous fallback via `castCattle`.
 *
 * @param {object} [options]
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options.animals=NO_ANIMAL_OPTIONS] World animal kit tuning forwarded to `castCattle`.
 * @param {Record<string, ReadonlyArray<readonly [boolean, boolean]>>} [options.casts=DEFAULT_LIVESTOCK_CASTS] Map of build name to `[grazing, far]` pairs pre-cast by `castFarmBeasts`.
 * @param {() => boolean} [options.pooled] Returns true when a worker pool is ready to accept jobs.
 * @param {((job: string, spec: { build: string, casts: ReadonlyArray<readonly [boolean, boolean]> }) => Promise<object[]>)|null} [options.run=null] Worker job runner returning packed attribute arrays per cast.
 * @param {string} [options.job='farm beasts'] Worker job name passed to `run`.
 * @param {(arrays: object) => import('three').BufferGeometry} [options.geometryOf] Converts worker attribute arrays into a `THREE.BufferGeometry`.
 * @returns {{
 *   castFarmBeasts: () => Promise<void> | null,
 *   cattleGeometry: (grazing: boolean, far: boolean, build?: string, fallen?: boolean) => import('three').BufferGeometry,
 *   clear: () => void,
 *   sheepGeometry: (grazing: boolean, far: boolean) => import('three').BufferGeometry,
 *   takeFarmBeasts: () => Promise<void> | null,
 * }}
 */
export function createLivestockCache({
  animals = NO_ANIMAL_OPTIONS,
  casts = DEFAULT_LIVESTOCK_CASTS,
  pooled = () => false,
  run = null,
  job = 'farm beasts',
  geometryOf = defaultGeometryOf,
} = {}) {
  const cast = new Map();
  let casting = null;

  /**
   * Returns a plain geometry for a cow, ox, or sheep facing +z on y = 0, consuming a pre-cast
   * worker geometry when available or casting synchronously otherwise.
   *
   * @param {boolean} grazing True for head down grazing, false for head up standing.
   * @param {boolean} far True for the lighter distant skin.
   * @param {string} [build='cow'] Animal build (`'cow'`, `'ox'`, `'sheep'`, etc.).
   * @param {boolean} [fallen=false] True for a dead animal pose (always cast synchronously).
   * @returns {import('three').BufferGeometry}
   */
  function cattleGeometry(grazing, far, build = 'cow', fallen = false) {
    const key = castKey(build, grazing, far),
      done = !fallen && cast.get(key);
    if (!done) return castCattle(grazing, far, build, fallen, animals);
    cast.delete(key);
    return done;
  }

  /**
   * Dispatches worker jobs to cast every `[grazing, far]` variant declared in `casts` while the
   * caller builds the rest of the land. Clears the cache on failure so synchronous fallback runs.
   *
   * @returns {Promise<void> | null} The in-flight casting promise, or `null` if no worker pool is active.
   */
  function castFarmBeasts() {
    if (!pooled() || !run) return null;
    const builds = Object.keys(casts);
    casting = Promise.all(builds.map(build => run(job, { build, casts: casts[build] })))
      .then(lists => {
        lists.forEach((list, i) => list.forEach((arrays, k) => cast.set(castKey(builds[i], ...casts[builds[i]][k]), geometryOf(arrays))));
      })
      .catch(() => cast.clear());
    return casting;
  }

  /** Returns the promise from the latest `castFarmBeasts()` call, or `null` if none was started. */
  const takeFarmBeasts = () => casting;

  /** Convenience wrapper returning a posed sheep geometry facing +z on y = 0. */
  const sheepGeometry = (grazing, far) => cattleGeometry(grazing, far, 'sheep');

  /** Drops any cached geometries and clears the pending worker promise. */
  function clear() {
    cast.clear();
    casting = null;
  }

  return { castFarmBeasts, cattleGeometry, clear, sheepGeometry, takeFarmBeasts };
}
