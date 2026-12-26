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
 * @module
 */

import { creasePixels } from '../../math/textures/cloth-textures.js';
import { skinPixels } from '../../math/people/skin-textures.js';
import { buildTodaysLook, todaysBodies, todaysHead } from './crowd-today.js';

/** The names the jobs go by. */
export const TODAY_JOBS = Object.freeze({ look: 'todays look', head: 'todays head', skin: 'todays skin', creases: 'todays creases' });

/** @returns {Record<string, Function>} The jobs by name, for `attachWorker`. */
export function todayJobs() {
  const buildBody = todaysBodies();
  return {
    [TODAY_JOBS.look]: ({ look, seed }) => buildTodaysLook(buildBody, look, seed),
    [TODAY_JOBS.head]: ({ look, seed }) => todaysHead(buildBody, look, seed),
    [TODAY_JOBS.skin]: skinPixels,
    [TODAY_JOBS.creases]: creasePixels,
  };
}
