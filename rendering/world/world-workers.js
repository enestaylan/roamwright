/**
 * The workers of a world made with `createWorld`: people's bodies and the clouds' tiles come from them, and the page draws on meanwhile.
 *
 * ```js
 * const workers = await createWorldWorkers();
 * createCrowdSystem({ scene, camera, orderCrowdLook: createBodyOrders(workers).orderCrowdLook });
 * ```
 *
 * On a page without a bundler the worker's modules are given the address of Three.js that the page's import map names, and those of the engine by
 * `roamwright/`, since the map does not reach into a worker.
 *
 * @level world
 * @need a world's slow work done by workers
 * @module
 */
import { readDevice } from '../../runtime/device/device.js';
import { createPool, PHONE_WORN_MS } from '../../runtime/workers/pool.js';
import { workerImports } from '../../runtime/workers/worker-imports.js';

/**
 * @param {object} [options]
 * @param {object} [options.host=globalThis] The browser's window: without a `Worker` in it the page does all the work itself.
 * @param {URL} [options.script] The world's own worker in place of the engine's, with `worldJobs` and what else it has to do. Where a bundler writes the page, give
 *   `createWorker` instead, for it finds a worker only where one is made.
 * @param {() => Worker} [options.createWorker] Starts one.
 * @param {number} [options.maxWorkers] As `createPool` takes it.
 * @param {number} [options.wornMs] As `createPool` takes it: on a phone `PHONE_WORN_MS`, elsewhere never, unless given.
 * @returns {Promise<object>} The pool of `createPool`, whose `pooled()` says whether there are workers.
 */
export async function createWorldWorkers({ host = globalThis, script: own, ...poolOptions } = {}) {
  if (typeof host.Worker !== 'function') return createPool(poolOptions); // unpooled
  let script = null;
  try {
    const three = import.meta.resolve?.('three');
    if (three) {
      const engines = new URL('./world-worker.js', import.meta.url);
      script = await workerImports(own ?? engines, { three, 'roamwright/': new URL('../../', engines) }); // the engine's own folder
    }
  } catch {
    // no import map names it: a bundler wrote the worker with all it needs
  }
  return createPool({
    wornMs: readDevice(host).aim === 'performance' ? PHONE_WORN_MS : Infinity,
    createWorker: () =>
      script ? new Worker(script, { type: 'module' }) : new Worker(new URL('./world-worker.js', import.meta.url), { type: 'module' }),
    ...poolOptions,
  });
}
