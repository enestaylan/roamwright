/** The workers of this world: the engine's own work, and the bodies of people dressed piece by piece. */
import { todayJobs } from '../../geometry/people/crowd-today-jobs.js';
import { worldJobs } from '../../rendering/world/world-jobs.js';
import { attachWorker } from '../../runtime/workers/worker.js';

attachWorker({ port: self, jobs: { ...worldJobs(), ...todayJobs() } });
