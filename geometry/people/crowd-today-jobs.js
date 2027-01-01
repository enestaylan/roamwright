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

import { measuredLook } from '../../motion/crowds/habits-clear.js';
import { creasePixels } from '../../math/textures/cloth-textures.js';
import { skinPixels } from '../../math/people/skin-textures.js';
import { takeKept } from '../../runtime/workers/kept-once.js';
import { buildTodaysLook, todaysBodies, todaysHead } from './crowd-today.js';
import { KIT_SHARES, peopleKit } from './people-kit.js';

/**
 * The names the jobs go by. `bodies` takes over what everybody is made from (people-kit.js), which `kit` makes a share of: a look and a head name it as what they
 * need, so that the pool gives them to workers which have made people before. The first of them on a worker takes longer than the next all the same.
 */
export const TODAY_JOBS = Object.freeze({
  bodies: 'todays bodies',
  kit: 'people kit',
  look: 'todays look',
  head: 'todays head',
  skin: 'todays skin',
  creases: 'todays creases',
});

/** @returns {Record<string, Function>} The jobs by name, for `attachWorker`. */
export function todayJobs() {
  const buildBody = todaysBodies();
  return {
    [TODAY_JOBS.bodies]: kit => (takeKept(kit), true),
    [TODAY_JOBS.kit]: peopleKit,
    [TODAY_JOBS.look]: ({ look, seed }) => measuredLook(buildTodaysLook(buildBody, look, seed), look),
    [TODAY_JOBS.head]: ({ look, seed }) => todaysHead(buildBody, look, seed),
    [TODAY_JOBS.skin]: skinPixels,
    [TODAY_JOBS.creases]: creasePixels,
  };
}

const FIRST = 6, // how many of an ordinary job the first body or head on a worker costs,
  FIRST_WITH_KIT = 2, //   and of one that was given the kit
  KITS = new WeakMap(), // by the pool: the kit its workers make
  STAY = 1; // how many workers that have made people stay when the pool rests: whoever comes near a visitor who stood a while is not met by the first of a new one. Each holds a hundred megabytes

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
  if (!KITS.has(pool)) KITS.set(pool, orderKit(pool));
  return TODAY_JOBS.bodies;
}
async function orderKit(pool) {
  if (!((pool.mostWorkers?.() ?? 0) > 1)) return; // (one alone keeps what it made)
  try {
    const shares = await Promise.all(Array.from({ length: KIT_SHARES }, (_, share) => pool.run(TODAY_JOBS.kit, share)));
    pool.prepare(TODAY_JOBS.bodies, Object.assign({}, ...shares), FIRST_WITH_KIT, true);
  } catch {
    // each worker makes its own
  }
}
/**
 * What jobs that make people wait for, beside the preparation they name as their `needs`.
 *
 * @param {object} pool The pool, after {@link readyForPeople}.
 * @returns {Promise<void> | null} Kept when its workers can be given what everybody is made from; never broken. Null for a pool that was not readied.
 */
export const kitOfPeople = pool => KITS.get(pool) ?? null;

/**
 * Has a job done that makes somebody, by a worker that has what everybody is made from, where the pool was readied for people; or else by any.
 *
 * @template T
 * @param {{ run: (job: string, input: unknown, transfer?: object[], needs?: ?string) => Promise<T> }} pool The workers.
 * @param {string} job Its name.
 * @param {unknown} input What it is told.
 * @returns {Promise<T>} Its answer.
 */
export async function runWithKit(pool, job, input) {
  const kit = KITS.get(pool);
  if (!kit) return pool.run(job, input);
  await kit;
  return pool.run(job, input, [], TODAY_JOBS.bodies);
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
