/**
 * The houses of a town of today built on workers, one form of one house at a time: a finely made house is some tens of milliseconds' work, which no
 * frame has when one walks into a street.
 *
 * ```js
 * import { cityHouseJobs, orderCityHouses } from 'roamwright/geometry/towns/city-house-jobs.js';
 * import { createPool } from 'roamwright/runtime/workers/pool.js';
 *
 * // the worker: attachWorker({ port: self, jobs: cityHouseJobs() });
 * const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
 * const makeHouse = orderCityHouses(pool); // the `makeHouse` of `createCityQuarterView`; without workers the page builds them itself
 * ```
 *
 * @level whole
 * @need a town's houses built without holding a frame
 * @module
 */
import { buildHouse } from './city-building.js';
import { LEVEL } from './city-window.js';

const HOUSE = 'city house',
  COST = 0.02; // of an ordinary job (runtime/workers/pool.js, run): a house is a few thousandths of a second, and does not wait behind a body

/** @returns {Record<string, Function>} The job by its name, for `attachWorker`. */
export const cityHouseJobs = () => ({ [HOUSE]: ({ spec, level }) => buildHouse(spec, { level }) });

/**
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool Workers that do {@link cityHouseJobs}.
 * @returns {(spec: object, level: number) => Promise<object>} The `makeHouse` of `createCityQuarterView`: what a worker cannot do the page does.
 */
export const orderCityHouses = pool => (spec, level) =>
  pool.run(HOUSE, { spec, level }, [], null, COST).catch(() => buildHouse(spec, { level }));

/**
 * The plainest forms of a town's houses, made side by side on the workers before the town is shown.
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool Workers that do {@link cityHouseJobs}.
 * @param {readonly object[]} houses The `houses` of a planned quarter.
 * @returns {Promise<object[]>} In their order, for `plain` of `createCityQuarterView`.
 */
export function orderPlainHouses(pool, houses) {
  const make = orderCityHouses(pool);
  return Promise.all(houses.map(house => make(house, LEVEL.far)));
}
