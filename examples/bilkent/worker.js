/**
 * What the workers of the campus do besides a world's usual: they build its ground, set out what stands and grows on it, grow its trees, cast its founder, dress its people, read who is in its houses, and make its cats, its dogs and its
 * buses.
 * @module
 */
import { closedJobs } from 'roamwright/geometry/premises/closed-squares.js';
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { houseJobs } from 'roamwright/motion/towns/house-people.js';
import { cityHouseJobs } from 'roamwright/geometry/towns/city-house-jobs.js';
import { farCountryJobs } from 'roamwright/geometry/towns/far-country.js';
import { streetTreeJobs } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { estateJobs } from './estates/work.js';
import { landJobs } from 'roamwright/geometry/ground/laid-country.js';
import { defineCityVehicles } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { CABS } from './extras/pickup.js';
import { vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { herdWork } from 'roamwright/rendering/animals/animal-herd-cast.js';
import { personJobs } from 'roamwright/rendering/people/person-jobs.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
import { bakeTreeImpostorRow } from 'roamwright/rendering/batches/tree-impostor-row.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
import { aroundCampus } from './around/country.js';
import { closedPlans } from './bodies.js';
import { BUILDINGS, laidPlans } from './buildings.js';
import * as graduate from './graduate.js';
import { company } from './graduate-company.js';
import { campusGround } from './ground.js';
import { HOUSES_READ } from './life/staff.js';
import { odeonJobs } from './odeon/body.js';
import { standingHeights, standingPlaces } from './standing.js';
import { founder } from './statue.js';
import { HERALD } from './data/gate-circle.js';

let told = null;
const ground = () => (told ??= campusGround(laidPlans)); // read once for its tiles and for what stands on it

defineCityVehicles(CABS);
attachWorker({
  port: self,
  jobs: {
    ...{
      ...worldJobs(),
      ...todayJobs(),
      ...vehicleJobs(),
      ...cityHouseJobs(),
      ...streetTreeJobs({ bake: bakeTreeImpostorRow }),
      ...closedJobs(() => closedPlans(Object.keys(BUILDINGS))),
      ...farCountryJobs(aroundCampus),
      ...landJobs(ground, land => ({
        ...estateJobs(land),
        'campus standing': () => standingPlaces({ surfaceAt: land().surfaceAt, groundAt: land().heightAt }, ground().roads),
        'campus heights': places => standingHeights({ groundAt: land().heightAt }, places),
      })),
      ...statueJobs({ founder, herald: { ...HERALD, people: { kinds: todaysGarments() } } }),
      ...personJobs({ graduate, ...company }),
    },
    'herd poses': input => herdWork(input),
    ...houseJobs(HOUSES_READ),
    ...odeonJobs(),
  },
});
