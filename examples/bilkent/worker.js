/**
 * What the workers of the campus do besides a world's usual: they build its ground, cast its founder, dress its people, read who is in its houses, and make its cats, its dogs and its
 * buses.
 * @module
 */
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { landJobs } from 'roamwright/geometry/ground/laid-country.js';
import { vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { herdWork } from 'roamwright/rendering/animals/animal-herd-cast.js';
import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import { plans } from './buildings.js';
import { campusGround } from './ground.js';
import { readHouse } from './life/read-house.js';
import { founder } from './statue.js';

attachWorker({
  port: self,
  jobs: {
    ...{ ...worldJobs(), ...todayJobs(), ...vehicleJobs(), ...landJobs(() => campusGround(plans)), ...statueJobs({ founder }) },
    'herd poses': input => herdWork(input),
    'people indoors': readHouse,
  },
});
