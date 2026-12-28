/** The workers of the page place-people.html. @module */
import { todayJobs } from '../geometry/people/crowd-today-jobs.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { attachWorker } from '../runtime/workers/worker.js';

attachWorker({ port: self, jobs: { ...worldJobs(), ...todayJobs() } });
