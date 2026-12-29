/** What the workers of the campus do besides a world's usual: they build its ground, cast its founder and dress its people. @module */
import { closedJobs } from 'roamwright/geometry/premises/closed-squares.js';
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { landJobs } from 'roamwright/geometry/ground/laid-country.js';
import { personJobs } from 'roamwright/rendering/people/person-jobs.js';
import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
import { vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import * as graduate from './graduate.js';
import { closedPlans } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import { campusGround } from './ground.js';
import { founder } from './statue.js';

attachWorker({
  port: self,
  jobs: {
    ...worldJobs(),
    ...todayJobs(),
    ...vehicleJobs(),
    ...closedJobs(() => closedPlans(Object.keys(BUILDINGS))),
    ...landJobs(() => campusGround(plans)),
    ...statueJobs({ founder }),
    ...personJobs({ graduate }),
  },
});
