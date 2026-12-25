/**
 * The bodies of a crowd made on a worker: some tenths of a second to a look, which no frame has.
 *
 * ```js
 * // the worker
 * import { crowdJobs } from 'roamwright/geometry/people/crowd-jobs.js';
 * import { attachWorker } from 'roamwright/runtime/workers/worker.js';
 *
 * attachWorker({ port: self, jobs: crowdJobs() });
 * ```
 *
 * On the page `createBodyOrders` (runtime/workers/figure-orders.js) asks for them.
 * @level place
 * @module
 */

import { createCrowdLookBuilder } from './crowd-look.js';
import { createFigureBuilder } from './figure-body.js';
import { putParts } from './person-parts.js';

/**
 * @param {object} [options]
 * @param {(look: object, seed: number, lod: number) => object} [options.buildBody] Builds one body; the engine's own if not given.
 * @returns {Record<string, Function>} The jobs by name, for `attachWorker`.
 */
export function crowdJobs({ buildBody = createFigureBuilder({ putParts }).buildBody } = {}) {
  const buildLook = createCrowdLookBuilder({ buildBody });
  return {
    'crowd look': ({ look, seed }) => buildLook(look, seed),
    'figure bodies': ({ look, seed, lods }) => lods.map(lod => buildBody(look, seed, lod)),
  };
}
