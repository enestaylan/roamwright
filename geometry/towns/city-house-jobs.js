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
 * @level place
 * @need a town's houses built without holding a frame
 * @module
 */
import { buildHouse } from './city-building.js';
import { CityFaces } from '../builder/city-surface.js';
import { buildFitting } from './street-fittings.js';
import { LEVEL } from './city-window.js';

const HOUSE = 'city house',
  THINGS = 'street things',
  COST = 0.02; // of an ordinary job (runtime/workers/pool.js, run): a house is a few thousandths of a second, and does not wait behind a body

function buildThings(items) {
  const faces = new CityFaces();
  for (const item of items) buildFitting(faces, item);
  return faces.parts();
}

/** @returns {Record<string, Function>} The jobs by their names, for `attachWorker`. */
export const cityHouseJobs = () => ({
  [HOUSE]: ({ spec, level }) => buildHouse(spec, { level }),
  [THINGS]: ({ items }) => buildThings(items),
});

/**
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool Workers that do {@link cityHouseJobs}.
 * @returns {(spec: object, level: number) => Promise<object>} The `makeHouse` of `createCityQuarterView`: what a worker cannot do the page does. By its `things`
 *   ({@link orderStreetThings}) the view has the things of the streets made too, near by only.
 */
export const orderCityHouses = pool =>
  Object.assign((spec, level) => pool.run(HOUSE, { spec, level }, [], null, COST).catch(() => buildHouse(spec, { level })), {
    things: orderStreetThings(pool),
  });

/**
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool Workers that do {@link cityHouseJobs}.
 * @returns {(items: object[]) => Promise<object>} The `makeThings` of `createCityQuarterView`: the lamps, benches and signs of a stretch of street, one mesh. What a worker cannot do the page does.
 */
export const orderStreetThings = pool => items => pool.run(THINGS, { items }, [], null, COST * 5).catch(() => buildThings(items));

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
