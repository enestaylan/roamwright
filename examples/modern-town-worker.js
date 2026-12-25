/**
 * The worker of the town-of-today page: it makes its vehicles, the bodies of its people and the steps of their dogs. It names its modules by
 * path, for a page's import map does not reach into its workers.
 * @module
 */

import { herdWork } from '../rendering/animals/animal-herd-cast.js';
import { todayJobs } from '../geometry/people/crowd-today-jobs.js';
import { vehicleJobs } from '../geometry/vehicles/vehicle-jobs.js';
import { attachWorker } from '../runtime/workers/worker.js';
import './modern-town-kinds.js';

attachWorker({ port: self, jobs: { ...todayJobs(), ...vehicleJobs(), 'herd poses': input => herdWork(input) } });
