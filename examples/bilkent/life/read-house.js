/** Who is where in a house of the campus, read out of its plan: by a worker, for it takes a while. @module */
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { readIndoors } from 'roamwright/motion/towns/people-indoors.js';
import { HOUSES_WITH_PEOPLE } from './indoors.js';
import { planOf } from './staff.js';

/**
 * @param {string} name Its file's name.
 * @returns {ReturnType<typeof readIndoors>}
 */
export const readHouse = name =>
  readIndoors(readBuilding(planOf(name)), HOUSES_WITH_PEOPLE.find(({ file }) => file === name).rows, { seed: 7 });
