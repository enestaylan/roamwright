/** What the workers of Times Square do besides a world's usual: its houses. They name their modules by path, for an import map does not reach them. @module */
import { cityHouseJobs } from '../../geometry/towns/city-house-jobs.js';
import { worldJobs } from '../../rendering/world/world-jobs.js';
import { attachWorker } from '../../runtime/workers/worker.js';

attachWorker({ port: self, jobs: { ...worldJobs(), ...cityHouseJobs() } });
