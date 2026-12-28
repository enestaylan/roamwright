/** What the workers of Istanbul today do besides a world's usual: its plan, its houses and its people. They name their modules by path, for an import map does not reach them. @module */
import { cityHouseJobs } from '../../geometry/towns/city-house-jobs.js';
import { vehicleJobs } from '../../geometry/vehicles/vehicle-jobs.js';
import { todayJobs } from '../../geometry/people/crowd-today-jobs.js';
import { herdWork } from '../../rendering/animals/animal-herd-cast.js';
import { worldJobs } from '../../rendering/world/world-jobs.js';
import { attachWorker } from '../../runtime/workers/worker.js';

attachWorker({
  port: self,
  jobs: { ...worldJobs(), ...todayJobs(), ...cityHouseJobs(), ...vehicleJobs(), 'herd poses': input => herdWork(input) },
});
