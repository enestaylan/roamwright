/** What the workers do where people are about: a world's usual, and their bodies and clothes. @module */
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';

attachWorker({ port: self, jobs: { ...worldJobs(), ...todayJobs() } });
