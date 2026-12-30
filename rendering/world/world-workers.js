/**
 * The workers of a world made with `createWorld`: people's bodies and the clouds' tiles come from them, and the page draws on meanwhile.
 *
 * ```js
 * const workers = await createWorldWorkers();
 * createCrowdSystem({ scene, camera, orderCrowdLook: createBodyOrders(workers).orderCrowdLook });
 * ```
 *
 * On a page without a bundler the worker's modules are given the addresses of Three.js and of the engine (`roamwright/`) that the page's
 * import map names, since the map does not reach into a worker.
 *
 * @level world
 * @need a world's slow work done by workers
 * @module
 */
import { coresToUse, readDevice } from '../../runtime/device/device.js';
import { createPool, PHONE_WORN_MS, workerCapacity } from '../../runtime/workers/pool.js';
import { workerImports } from '../../runtime/workers/worker-imports.js';

// Each worker reads the world's ground for itself, and a browser gives one page and all its workers together four gigabytes for what scripts hold: with fourteen of them, on a Mac of
// fifteen cores, a campus of a thousand houses broke the page before it stood. And more of them bring no world sooner: the page's own thread is the
// slowest, so that with eight of them the campus stood as soon as with six and cost all cores together a tenth more.
const MOST_WORKERS = 6;

// Where the page's import map has the engine's folder, for a world's own worker that names its modules as the page does.
function engineByName() {
  try {
    return { 'roamwright/': import.meta.resolve('roamwright/') };
  } catch {
    return {}; // the map tells of no such name
  }
}

/**
 * @param {object} [options]
 * @param {object} [options.host=globalThis] The browser's window: without a `Worker` in it the page does all the work itself.
 * @param {URL} [options.script] The world's own worker in place of the engine's, with `worldJobs` and what else it has to do. Where a bundler writes the page, give
 *   `createWorker` instead, for it finds a worker only where one is made.
 * @param {() => Worker} [options.createWorker] Starts one.
 * @param {number} [options.maxWorkers] As `createPool` takes it: one for every core but one unless given, and at most 8, for all of them share the page's memory.
 * @param {number} [options.wornMs] As `createPool` takes it: on a phone `PHONE_WORN_MS`, elsewhere never, unless given.
 * @returns {Promise<object>} The pool of `createPool`, whose `pooled()` says whether there are workers.
 */
export async function createWorldWorkers({ host = globalThis, script: own, ...poolOptions } = {}) {
  if (typeof host.Worker !== 'function') return createPool(poolOptions); // unpooled
  let three = null,
    script = null;
  try {
    three = import.meta.resolve?.('three');
  } catch {
    // no import map names it: a bundler wrote the worker with all it needs
  }
  if (three)
    script = await workerImports(own ?? new URL('./world-worker.js', import.meta.url), { three, ...engineByName() }).catch(error => {
      console.warn(error.message);
      return null;
    });
  return createPool({
    maxWorkers: Math.min(workerCapacity(coresToUse(host)), MOST_WORKERS),
    wornMs: readDevice(host).aim === 'performance' ? PHONE_WORN_MS : Infinity,
    createWorker: () =>
      script ? new Worker(script, { type: 'module' }) : new Worker(new URL('./world-worker.js', import.meta.url), { type: 'module' }),
    ...poolOptions,
  });
}
