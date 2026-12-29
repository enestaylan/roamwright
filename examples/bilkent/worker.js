/** What the workers of the campus do besides a world's usual: they build its ground, dress its people, read who is in its houses, and make its cats, its dogs and its buses. @module */
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { landJobs } from 'roamwright/geometry/ground/laid-country.js';
import { vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { herdWork } from 'roamwright/rendering/animals/animal-herd-cast.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import { plans } from './buildings.js';
import { campusGround } from './ground.js';
import { readHouse } from './life/read-house.js';

attachWorker({
  port: self,
  jobs: {
    ...{ ...worldJobs(), ...todayJobs(), ...vehicleJobs(), ...landJobs(() => campusGround(plans)) },
    'herd poses': input => herdWork(input),
    'people indoors': readHouse,
  },
});
