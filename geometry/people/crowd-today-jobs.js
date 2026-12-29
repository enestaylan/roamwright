/**
 * The bodies and the near heads of people of today, and the pixels of their skin and clothes, made on a worker: some tenths of a second each, which no frame has. The
 * worker of a page without a bundler is told where the packages are that this imports (runtime/workers/worker-imports.js).
 *
 * ```js
 * // the worker
 * import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
 * import { attachWorker } from 'roamwright/runtime/workers/worker.js';
 *
 * attachWorker({ port: self, jobs: todayJobs() });
 * ```
 *
 * On the page `createStreetPeople` (rendering/towns/street-people.js) asks for them.
 *
 * @level whole
 * @need the people of a town of today made on a worker, so that the page never stops for them
 * @module
 */

import { creasePixels } from '../../math/textures/cloth-textures.js';
import { skinPixels } from '../../math/people/skin-textures.js';
import { buildTodaysLook, todaysBodies, todaysHead } from './crowd-today.js';

/**
 * The names the jobs go by. `bodies` does nothing of its own: a look and a head name it as what they need, so that the pool gives them to workers which have
 * made people before. The first of them on a worker has the net of the body and the feet worked out, and takes many times as long as the next.
 */
export const TODAY_JOBS = Object.freeze({
  bodies: 'todays bodies',
  look: 'todays look',
  head: 'todays head',
  skin: 'todays skin',
  creases: 'todays creases',
});

/** @returns {Record<string, Function>} The jobs by name, for `attachWorker`. */
export function todayJobs() {
  const buildBody = todaysBodies();
  return {
    [TODAY_JOBS.bodies]: () => true,
    [TODAY_JOBS.look]: ({ look, seed }) => buildTodaysLook(buildBody, look, seed),
    [TODAY_JOBS.head]: ({ look, seed }) => todaysHead(buildBody, look, seed),
    [TODAY_JOBS.skin]: skinPixels,
    [TODAY_JOBS.creases]: creasePixels,
  };
}

const FIRST = 6, // how many of the next the first body or head on a worker costs
  STAY = 2; // how many workers that have made people stay when the pool rests: whoever comes near a visitor who stood a while is not met by the first of a new one

/**
 * Readies a pool for the jobs of people: they go to workers that have made some before, and some of those stay.
 *
 * @param {{ prepareOnce?: Function, keepWarm?: Function }} pool A worker pool (runtime/workers/pool.js).
 * @returns {?string} What the jobs name as their `needs`.
 */
export function readyForPeople(pool) {
  if (!pool.prepareOnce || !pool.keepWarm) return null; // (one of a world's own that only runs jobs)
  pool.prepareOnce(TODAY_JOBS.bodies, () => null, FIRST);
  pool.keepWarm(TODAY_JOBS.bodies, STAY);
  return TODAY_JOBS.bodies;
}

/**
 * How many looks may be out with the workers at once: one worker is left free of them, so that the head of somebody who stands before the visitor does not wait
 * for a body to be done first.
 *
 * @param {{ poolSize: Function, mostWorkers?: Function }} pool A worker pool (runtime/workers/pool.js).
 * @returns {number} Of a pool of two or less, one more than there are workers: the next begins at once.
 */
export function looksBesideHeads(pool) {
  const most = pool.mostWorkers?.() ?? 0;
  return most > 2 ? most - 1 : pool.poolSize() + 1;
}
