/**
 * The worker of a world made with `createWorld`: it builds people's bodies, fills the clouds' tiles and
 * takes the pictures of trees seen from afar, which no frame has time for.
 * `createWorldWorkers` (rendering/world/world-workers.js) starts it.
 *
 * @level world
 * @module
 */
import { crowdJobs } from '../../geometry/people/crowd-jobs.js';
import { cloudTextureFills } from '../../math/textures/cloud-textures.js';
import { fillPixels } from '../../math/textures/surface-textures.js';
import { attachWorker } from '../../runtime/workers/worker.js';
import { bakeTreeImpostorRow } from '../batches/tree-impostor-row.js';

attachWorker({
  port: globalThis,
  jobs: {
    ...crowdJobs(),
    'cloud texture': ({ name, seed }) => fillPixels(cloudTextureFills({ seed })[name]),
    'tree picture': tree => bakeTreeImpostorRow(tree),
  },
});
