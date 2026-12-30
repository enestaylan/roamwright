/**
 * A town's vehicles and those who sit in them, made on workers: all kinds together are over a second's work, which no frame has. The worker
 * of a page without a bundler is told where the packages are that this imports (runtime/workers/worker-imports.js).
 *
 * ```js
 * // the worker hands these to `attachWorker` (runtime/workers/worker.js)
 * const jobs = vehicleJobs();
 *
 * // the page asks as early as it can, while the town's streets are laid out; `pool` is that of `createPool` (runtime/workers/pool.js)
 * const pool = { run: async (job, input) => jobs[job](input) };
 * const made = await orderVehicles(pool, { names: ['taxi', 'bus'] });
 * ```
 *
 * `createVehicleFleet({ group, uniforms, ...made })` then draws them.
 *
 * Only names go to the workers, since a recipe holds functions. So a world that tells of kinds of its own (`defineKind`) does so in a module
 * that the page and the worker both import.
 *
 * @level whole
 * @need a town's vehicles, my own among them, made without holding up the page
 * @module
 */

import { SEATED_LOOKS, seatPerson } from '../people/seated-person.js';
import { runWithKit } from '../people/crowd-today-jobs.js';
import { buildVehicle } from './vehicle-build.js';
import { DRIVES } from './vehicle-inside.js';
import { vehicleKind, vehicleKinds } from './vehicle-kinds.js';
import { VEHICLE_LEVELS } from './vehicle-mesh.js';

/** How many people sit in a town's vehicles before they come again: five who drive and as many who are driven, by turns. */
export const RIDERS = 10;

const JOBS = Object.freeze({ forms: 'vehicle forms', riders: 'vehicle riders' });

// How many workers make the riders: the first figure on a worker takes it ten times as long as the next, so ten workers with one each did four times the work.
const SEATING = 2;

/**
 * Builds a kind of vehicle in all its levels of detail.
 *
 * @param {string | import('./vehicle-kinds.js').VehicleKind} kind Its name, or its row.
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list, where a page has more than one world.
 * @returns {ReturnType<typeof buildVehicle>[]} From the nearest to the farthest off.
 */
export const vehicleForms = (kind, { list } = {}) => VEHICLE_LEVELS.map((_, level) => buildVehicle(kind, level, { list }));

/**
 * Seats one of those who are seen in the vehicles.
 *
 * @param {number} number Which, below {@link RIDERS}: the even ones drive.
 * @returns {ReturnType<typeof seatPerson>} The figure.
 */
export const vehicleRider = number => seatPerson((number * 4) % SEATED_LOOKS, { hands: number % 2 ? null : DRIVES.hands });

/**
 * What a worker does for a town's vehicles.
 *
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list, where a page has more than one world.
 * @returns {Record<string, Function>} The jobs by name, for `attachWorker`.
 */
export const vehicleJobs = ({ list } = {}) => ({
  [JOBS.forms]: name => vehicleForms(name, { list }),
  [JOBS.riders]: numbers => numbers.map(vehicleRider),
});

// What each pool was asked for already: the buses and the cars of one place have the same people in them, who take longer to make than all their vehicles.
const ordered = new WeakMap();

/**
 * Has a town's vehicles made by workers that do {@link vehicleJobs}: each kind and each rider once, however often it is asked for.
 *
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool The workers.
 * @param {object} [options]
 * @param {string[]} [options.names] The kinds that are seen; all of them, the world's own too, if not said.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list, where a page has more than one world.
 * @returns {Promise<{ kinds: object, forms: Record<string, ReturnType<typeof vehicleForms>>, seated: Array<ReturnType<typeof vehicleRider>> }>} What
 *   `createVehicleFleet` (rendering/vehicles/vehicle-fleet.js) takes. What no worker could make is left out, and is made where it is used.
 */
export async function orderVehicles(pool, { list, names = Object.keys(vehicleKinds(list)) } = {}) {
  let own = ordered.get(pool);
  if (!own) ordered.set(pool, (own = new Map()));
  const run = (job, input, of) => {
      const key = `${job} ${input}`,
        has = own.get(key);
      if (has && has.of === of) {
        const made = has.made ?? has.seen.deref();
        if (made) return made;
      }
      const order = {
        of,
        made: (job === JOBS.riders ? runWithKit(pool, job, input) : pool.run(job, input)).catch(() => (own.delete(key), null)),
        seen: null,
      };
      own.set(key, order);
      // whoever asks while it is made, or while another still has it, is given the same; it is not held for those who may never ask
      void order.made.then(made => {
        if (made) Object.assign(order, { made: null, seen: new WeakRef(made) });
      });
      return order.made;
    },
    kinds = Object.fromEntries(names.map(name => [name, vehicleKind(name, list)])),
    all = Array.from({ length: RIDERS }, (_, number) => number),
    shares = Array.from({ length: SEATING }, (_, i) => all.filter(number => number % SEATING === i));
  const [forms, rows] = await Promise.all([
    Promise.all(names.map(name => run(JOBS.forms, name, list))),
    Promise.all(shares.map(numbers => run(JOBS.riders, numbers, null))),
  ]);
  const seated = [];
  shares.forEach((numbers, i) => numbers.forEach((number, at) => (seated[number] = rows[i]?.[at] ?? null)));
  return { kinds, forms: Object.fromEntries(names.map((name, i) => [name, forms[i]])), seated };
}
