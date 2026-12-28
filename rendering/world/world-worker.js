/**
 * The worker of a world made with `createWorld`: it builds people's bodies, fills the clouds' tiles and
 * takes the pictures of trees seen from afar, which no frame has time for.
 * `createWorldWorkers` (rendering/world/world-workers.js) starts it.
 *
 * @level world
 * @module
 */
import { attachWorker } from '../../runtime/workers/worker.js';
import { worldJobs } from './world-jobs.js';

attachWorker({ port: globalThis, jobs: worldJobs() });
