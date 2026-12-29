/**
 * The life in the streets of a town of today, as one call: what drives and who walks, minding each other at the lights and the crossings. Workers make
 * them, and they come once the town itself has been seen.
 *
 * ```js
 * const quarter = planQuarter({ seed: 7 });
 * let city = null,
 *   streets = null;
 * await createWorld({
 *   name: 'The quarter',
 *   land: () => quarterLand({ quarter, river: null }),
 *   workers: { script: new URL('./worker.js', import.meta.url) }, // it does `todayJobs()` and `vehicleJobs()` besides a world's own
 *   ...{ houses: false, people: false },
 *   build(world) {
 *     city = standCityQuarter({ world, quarter });
 *     streets = fillCityStreets({ world, city, quarter, traffic: { count: 60 }, people: { count: 300, city: 'american', season: 'cool' } });
 *   },
 *   onFrame(seconds) {
 *     city?.update();
 *     streets?.update(seconds);
 *   },
 * });
 * ```
 *
 * On the squares and pavements of a true map, `walkers` says what `createOpenWalkers` is to know: the ways, the sights, who sits where.
 *
 * @level world
 * @need the streets of a town of today full of life, people and traffic together, by one call
 * @module
 */
import { todayJobs } from '../../geometry/people/crowd-today-jobs.js';
import { vehicleJobs } from '../../geometry/vehicles/vehicle-jobs.js';
import { createOutlineField } from '../../math/plane/outline-field.js';
import { createOpenWalkers } from '../../motion/towns/open-walkers.js';
import { nextFrame } from '../../runtime/frames/frame-yield.js';
import { createPool } from '../../runtime/workers/pool.js';
import { herdWork } from '../animals/animal-herd-cast.js';
import { createCityTraffic } from './city-traffic.js';
import { createStreetLife } from '../towns/street-life.js';
import { paintStreetPeople } from '../towns/street-people.js';

// What stands in for the workers of a world that has none: the page does each job itself.
function pageAlone() {
  const jobs = { ...todayJobs(), ...vehicleJobs(), 'herd poses': input => herdWork(input) },
    pool = createPool();
  pool.doOnPage(Object.fromEntries(Object.keys(jobs).map(job => [job, async () => ({ jobs })])));
  return pool;
}

const WHOLE_HEADS = 24; // people near by with a head of their own on the level that holds nothing back: all that a street shows by their faces

/**
 * @param {object} o
 * @param {object} o.world What `createWorld` hands to `build`. Without `workers` the page makes them all itself, which holds it for some seconds.
 * @param {ReturnType<typeof import('../towns/city-in-world.js').standCityQuarter>} o.city The town as it stands.
 * @param {object} o.quarter What it was made of: `plan`, `heightAt`, `houses`, `fittings`.
 * @param {object} [o.traffic] More for `createCityTraffic`: how many drive, trams, buses, which streets have cars at their kerbs.
 * @param {object} [o.walkers] For `createOpenWalkers`, where people walk by `ways` of the place's own and not along the pavements of the plan. Nobody
 *   walks through a house unless it brings an `isFree`.
 * @param {object} [o.people] More for `createStreetLife`: how many, of what city and season, who else is met.
 * @returns {{ ready: Promise<void>, traffic: ReturnType<typeof createCityTraffic>, life: () => ?ReturnType<typeof createStreetLife>, update: (dt: number) => boolean, raised: () => number }}
 *   `update`, once a frame after the city's: moves and draws all of them; true once every one of them is there. `life` is null until then.
 *   `raised()`: how much of it all stands, from 0 to 1, for `world.tellRaised`.
 */
export function fillCityStreets({ world, city, quarter, traffic: driving = {}, walkers: open, people = {} }) {
  const { worldGroup: group, renderer, scene, camera, workers, sky, seed } = world,
    pool = workers ?? pageAlone(),
    { plan, heightAt, houses, fittings } = quarter,
    { uniforms, glassUniforms, air } = city,
    drawn = { group, renderer, scene, camera, uniforms, pool, seed },
    traffic = createCityTraffic({ ...drawn, quarter, glassUniforms, ...driving });
  let life = null,
    level = {};
  function follow(now) {
    level = now;
    traffic.setReach(level.reach ?? 1);
    life?.follow(level);
  }
  world.followLevel?.({ people: () => !!life, crowd: () => !!life }, follow, () => life?.crowd.crowds ?? []);

  function openWalkers(streets) {
    const houseAt = createOutlineField(houses.map(({ footprint }) => footprint));
    return createOpenWalkers({ heightAt, seed, streets, isFree: (x, z) => houseAt(x, z) < 0, ...open });
  }
  async function begin() {
    await Promise.all([traffic.ready, paintStreetPeople(pool)]);
    const { signals, traffic: driven, poseOf } = traffic;
    await nextFrame(); // the vehicles, who walks and what is seen of them, each in a frame of its own
    const walkers = open && openWalkers({ plan, signals, traffic: driven });
    await nextFrame();
    life = createStreetLife({
      ...{ ...drawn, plan, heightAt, items: fittings.items, sun: sky.sun, getWind: () => sky.wind?.wind },
      ...{ signals, traffic: driven, poseOf },
      ...(open && { walkers }),
      ...(level.detail > 1 && { heads: WHOLE_HEADS }),
      ...people,
    });
    life.follow(level);
    traffic.walkers.on = life.walkers.on;
  }
  return {
    ...{ ready: begin(), traffic },
    life: () => life,
    raised: () => life?.raised() ?? 0,
    update(dt) {
      const night = air.isDark(),
        seconds = traffic.update(dt, night);
      return life?.update(dt, seconds, night) ?? false;
    },
  };
}
