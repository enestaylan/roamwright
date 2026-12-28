/** What the workers of the campus do besides a world's usual: they build its ground. @module */
import { landJobs } from 'roamwright/geometry/ground/laid-country.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import { plans } from './buildings/index.js';
import { campusGround } from './ground.js';

attachWorker({ port: self, jobs: { ...worldJobs(), ...landJobs(() => campusGround(plans)) } });
