/**
 * The plans of the houses whose rooms a worker furnishes, sent to it once: a great house is read in a tenth of a second and has hundreds of rooms, and each of them is a job of its own.
 *
 * ```js
 * import { askOfHouse } from 'roamwright/geometry/premises/held-plans.js';
 * import { createPool } from 'roamwright/runtime/workers/pool.js';
 *
 * const pool = createPool(), // whose workers do `worldJobs`
 *   plan = { name: 'Hut', outline: [[0, 0], [0, 4], [5, 4], [5, 0]], storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [2.5, 0] }] } }] };
 * askOfHouse(pool, 'room furniture', plan, { id: 0, within: [[[0, 0], [0, 4], [5, 4], [5, 0]]] }).catch(() => null); // refused where there are no workers
 * ```
 *
 * @level part
 * @need workers that do many jobs for one large house
 * @module
 */
import { readBuilding } from './building-plan.js';

const JOB = 'house plan',
  COST = 3, // what it is to a worker to read one, in rooms furnished
  READ = 3; // buildings a worker keeps read: whoever goes in is in one house, and may turn to the next

const names = new WeakMap(); // by plan, on the page: two houses may be called the same
let count = 0;

/**
 * Has a worker do a job for a house, one that holds its plan where there is any.
 *
 * @param {object} pool A `createPool` whose workers do {@link heldPlans}. @param {string} job
 * @param {object} plan As `readBuilding` takes it. @param {object} input What else the job is told: it finds the plan's name with it as `house`.
 * @returns {Promise<unknown>} Refused where there are no workers, or the plan holds functions of its own.
 */
export function askOfHouse(pool, job, plan, input) {
  if (!names.has(plan)) names.set(plan, `${JOB} ${count++}`);
  const house = names.get(plan);
  pool.prepareOnce(house, () => ({ house, plan }), COST, JOB);
  return pool.run(job, { ...input, house }, [], house);
}

/**
 * The worker's side.
 *
 * @returns {{ jobs: Record<string, Function>, buildingOf: (house: string) => ReturnType<typeof readBuilding> }} `jobs` for `attachWorker`; `buildingOf` gives a house that was sent, as it was read.
 */
export function heldPlans() {
  const plans = new Map(),
    read = new Map(); // the last asked for at the end
  function buildingOf(house) {
    if (!plans.has(house)) throw new RangeError(`heldPlans: no plan was sent of ${house}`);
    const building = read.get(house) ?? readBuilding(plans.get(house));
    read.delete(house);
    read.set(house, building);
    if (read.size > READ) read.delete(read.keys().next().value);
    return building;
  }
  return {
    buildingOf,
    jobs: {
      [JOB]({ house, plan }) {
        plans.set(house, plan);
        buildingOf(house);
        return null;
      },
    },
  };
}
