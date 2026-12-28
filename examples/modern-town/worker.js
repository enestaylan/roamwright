/** What the workers of the town do besides a world's usual: its houses, its vehicles, its people and their dogs. They name their modules by path, for an import map does not reach them. @module */
import { todayJobs } from '../../geometry/people/crowd-today-jobs.js';
import { cityHouseJobs } from '../../geometry/towns/city-house-jobs.js';
import { vehicleJobs } from '../../geometry/vehicles/vehicle-jobs.js';
import { herdWork } from '../../rendering/animals/animal-herd-cast.js';
import { worldJobs } from '../../rendering/world/world-jobs.js';
import { attachWorker } from '../../runtime/workers/worker.js';
import './kinds.js';

attachWorker({
  port: self,
  jobs: { ...worldJobs(), ...todayJobs(), ...cityHouseJobs(), ...vehicleJobs(), 'herd poses': input => herdWork(input) },
});
