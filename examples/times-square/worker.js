/** What the workers of Times Square do besides a world's usual: its houses, its vehicles and its people. They name their modules by path, for an import map does not reach them. @module */
import { cityHouseJobs } from '../../geometry/towns/city-house-jobs.js';
import { screenCastJobs } from '../../geometry/people/screen-cast-jobs.js';
import { todayJobs } from '../../geometry/people/crowd-today-jobs.js';
import { defineCityVehicles } from '../../geometry/vehicles/vehicle-kinds.js';
import { vehicleJobs } from '../../geometry/vehicles/vehicle-jobs.js';
import { herdWork } from '../../rendering/animals/animal-herd-cast.js';
import { worldJobs } from '../../rendering/world/world-jobs.js';
import { attachWorker } from '../../runtime/workers/worker.js';
import { vehicles } from './vehicles.js';

defineCityVehicles(vehicles);
attachWorker({
  port: self,
  jobs: {
    ...worldJobs(),
    ...todayJobs(),
    ...screenCastJobs(),
    ...cityHouseJobs(),
    ...vehicleJobs(),
    'herd poses': input => herdWork(input),
  },
});
