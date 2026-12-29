/** What the workers of Istanbul today do besides a world's usual: its ground, its houses, its traffic, its people and its beasts. @module */
import { landJobs } from 'roamwright/geometry/ground/laid-country.js';
import { cityHouseJobs } from 'roamwright/geometry/towns/city-house-jobs.js';
import { vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { streetTreeJobs } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { herdWork } from 'roamwright/rendering/animals/animal-herd-cast.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import { landOptions } from './land.js';

attachWorker({
  port: self,
  jobs: {
    ...worldJobs(),
    ...landJobs(landOptions),
    ...todayJobs(),
    ...cityHouseJobs(),
    ...streetTreeJobs(),
    ...vehicleJobs(),
    'herd poses': input => herdWork(input),
  },
});
