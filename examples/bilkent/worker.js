/**
 * What the workers of the campus do besides a world's usual: they build its ground, grow its trees, cast its founder, dress its people, read who is in its houses, and make its cats, its dogs and its
 * buses.
 * @module
 */
import { closedJobs } from 'roamwright/geometry/premises/closed-squares.js';
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { houseJobs } from 'roamwright/motion/towns/house-people.js';
import { cityHouseJobs } from 'roamwright/geometry/towns/city-house-jobs.js';
import { streetTreeJobs } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { estateJobs } from './estates/work.js';
import { landJobs } from 'roamwright/geometry/ground/laid-country.js';
import { vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { herdWork } from 'roamwright/rendering/animals/animal-herd-cast.js';
import { personJobs } from 'roamwright/rendering/people/person-jobs.js';
import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
import { bakeTreeImpostorRow } from 'roamwright/rendering/batches/tree-impostor-row.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import { closedPlans } from './bodies.js';
import { BUILDINGS, plans } from './buildings.js';
import * as graduate from './graduate.js';
import { company } from './graduate-company.js';
import { campusGround } from './ground.js';
import { HOUSES_READ } from './life/staff.js';
import { founder } from './statue.js';

attachWorker({
  port: self,
  jobs: {
    ...{
      ...worldJobs(),
      ...todayJobs(),
      ...vehicleJobs(),
      ...cityHouseJobs(),
      ...estateJobs(),
      ...streetTreeJobs({ bake: bakeTreeImpostorRow }),
      ...closedJobs(() => closedPlans(Object.keys(BUILDINGS))),
      ...landJobs(() => campusGround(plans)),
      ...statueJobs({ founder }),
      ...personJobs({ graduate, ...company }),
    },
    'herd poses': input => herdWork(input),
    ...houseJobs(HOUSES_READ),
  },
});
