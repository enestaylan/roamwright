/**
 * Who is in the houses of a place, told house by house: the plan, how many there are at most, and the rows of `peopleIndoors` that say who does what in which room. A worker reads the rooms while
 * the page is open, once somebody comes near the house; without one the page does.
 *
 * ```js
 * const plan = { name: 'Refectory', at: [40, 12], turn: 0.4, outline: [[0, 0], [0, 12], [18, 12], [18, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', use: 'refectory', doors: [{ at: [0, 6], wide: 1.4 }] } }] };
 * const houses = [{ name: 'refectory', plan, most: 60, middle: [9, 6], reach: 12, rows: [{ room: 'hall', does: 'eat', share: 0.8 }] }];
 * const jobs = houseJobs(houses); // of the world's worker, beside `worldJobs()`
 * const movers = createHousePeople(houses, { hour: 12 }); // among the `movers` of a world's people; with `workers`, the pool, they are read there
 * ```
 *
 * @level place
 * @need the people in the houses of a place, by the plans of those houses
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { doorsOut } from '../../geometry/premises/doors-out.js';
import { readBuilding } from '../../geometry/premises/building-plan.js';
import { createLiftPassenger } from './lift-passengers.js';
import { createLatePeople } from './late-people.js';
import { placesOf } from './chair-parties.js';
import { indoorsOf, readIndoors, readIndoorsInSteps } from './people-indoors.js';
import { createPosts } from './at-posts.js';
import { createPlacePeopleInSteps } from './place-people.js';
import { restOfHouse } from './rest-of-house.js';

const JOB = 'people indoors',
  BEHIND_COUNTER = { serve: 5, '': 2 }, // what their hands are at, by how often
  STAYS = [0.4, 1.4]; // minutes at one spot

// Prepare their movements on approach as usual. Only the drawing waits for the doorway.
// A world can dress the plan with a different front, keeping its name and placement.
/**
 * Give a house's other movers the same sight lines as its visitors.
 *
 * @param {object} plan The house plan, with `peopleAtDoors` in metres.
 * @returns {{visibleFrom?: Function}} With `peopleAtDoors`, a test of the eye, its current home and the furniture's readiness. Without it distance alone decides.
 * @example
 * import { houseVisibility } from 'roamwright/motion/towns/house-people.js';
 *
 * const plan = {
 *   name: 'Shop', at: [40, 10], y: 2, peopleAtDoors: 4, outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * };
 * const { visibleFrom } = houseVisibility(plan);
 * const atDoor = visibleFrom({ x: 46, y: 3.6, z: 19 }, null);
 */
export function houseVisibility(plan) {
  const reach = plan.peopleAtDoors;
  if (reach == null) return {};
  const doors = doorsOut(plan, { courts: true });
  return {
    visibleFrom(eye, home, furnished) {
      if (furnished && !furnished(plan)) return false;
      if (home === plan || (home && home.name === plan.name && home.at === plan.at)) return true;
      for (const door of doors) {
        if (eye.y < door.y || eye.y > door.y + door.high) continue;
        const dx = eye.x - door.x,
          dz = eye.z - door.z,
          before = dx * door.nx + dz * door.nz;
        if (before >= 0 && before <= reach && Math.abs(dx * door.nz - dz * door.nx) <= door.width / 2) return true;
      }
      return false;
    },
  };
}

/** Metres past a house to which those in it are drawn. */
export const HOUSE_SEEN = 45;

// Storeys read by different jobs may share the same walk, even if they use different doors.
function floorPeople(floors, storey) {
  if (!floors.has(storey.floor)) floors.set(storey.floor, []);
  return { ...indoorsOf(storey), traffic: floors.get(storey.floor) };
}

/**
 * @typedef {object} HouseWithPeople
 * @property {string} name What it is called.
 * @property {object} plan Its plan, `at` where it stands and with its `turn`. Set `plan.peopleAtDoors` in metres to draw its visitors, workers and games only within the house and up to that far before its entrances.
 * @property {number} most How many are in it at most.
 * @property {Record<string, number>} [dressed] How many of those are dressed for what they do there (`createLatePeople`): for `run` and `stretch`, `{ sport: 20 }`.
 * @property {Record<string, number>} [teachers] How many before its classes at most, by the names of their looks: whom the `teacher` of a row asks for.
 * @property {Object<string, object | (object | null)[]>} [usual] Who is in the rooms no row tells of, by their use (`restOfHouse`).
 * @property {[number, number]} middle The middle of the rooms they are in, `[x, z]` of the plan. @property {number} reach How far those go from there, metres.
 * @property {object[]} rows Who is in it (`peopleIndoors`), plus a `ride` row for each `createLiftPassenger`.
 * @property {string[]} [looks] What all of them wear, by the names of the crowd's looks. A house whose people are dressed in more ways than one is told once for each, by another `name`.
 * @property {object[]} [games] What is played in its halls (`houseGames`, house-movers.js).
 * @property {object[]} [staff] Who works behind its counters: posts of `createPosts` whose `spots` are `[x, z]` of the plan, with one `yaw` for all of them, in the plan too, or `[x, z, yaw, what their hands are at there]`, and the `storey` they are on (0).
 */

/**
 * What a worker does for `createHousePeople`, among the jobs of `attachWorker`.
 *
 * @param {HouseWithPeople[]} houses @param {{ seed?: number }} [options]
 * @returns {Record<string, (name: string) => object[]>}
 */
export const houseJobs = (houses, { seed = 7 } = {}) => ({
  [JOB](name) {
    const house = houses.find(one => one.name === name);
    if (!house) throw new RangeError(`houseJobs: no house is called '${name}'; there are ${houses.map(one => one.name).join(', ')}`);
    const building = readBuilding(house.plan),
      { rows, usual } = house;
    return readIndoors(building, usual ? [...rows, ...restOfHouse(building, rows, usual, seed)] : rows, { seed });
  },
});

/**
 * @param {HouseWithPeople[]} houses
 * @param {object} [options]
 * @param {object | Promise<object | null> | null} [options.workers=null] The world's pool, or a promise of it, whose worker does `houseJobs` of the same houses.
 * @param {number} [options.hour=12] The hour it begins at. @param {number} [options.seed=7] Decides what is left to chance.
 * @param {number} [options.seen=45] Metres past a house to which those in it are drawn.
 * @returns {(ReturnType<typeof createLatePeople> & { inRooms: true })[]} One for each house.
 */
export function createHousePeople(houses, { workers = null, hour = 12, seed = 7, seen = HOUSE_SEEN } = {}) {
  const here = houseJobs(houses, { seed }),
    traffic = new Map();
  return houses.map(({ name, plan, rows, most, dressed, looks, teachers, middle: [x, z], reach }) => {
    if (!traffic.has(plan)) traffic.set(plan, new Map());
    const floors = traffic.get(plan);
    const [mx, mz] = placesOf(plan)(x, z),
      read = () => Promise.resolve(workers).then(pool => (pool?.pooled() ? pool.run(JOB, name) : here[JOB](name)));
    const passengers = rows.filter(row => row.ride).map(row => createLiftPassenger(plan, row.ride));
    const people = createLatePeople({
      ...{ most: most - passengers.length, dressed, looks, keepers: teachers, reach, hour, seen, middle: { x: mx, z: mz } },
      told: () => read().then(storeys => storeys.map(storey => floorPeople(floors, storey))),
    });
    // Reserve their places before the worker dresses the rest. The house remains one crowd.
    if (passengers.length) {
      const { update } = people;
      // Presets show a prefix of the crowd. Keep whoever operates a car in sight at every level.
      people.figures = [...passengers.flatMap(rider => rider.figures), ...people.figures];
      people.update = (dt, hour, eye) => {
        update(dt, hour, eye);
        for (const rider of passengers) {
          rider.update(dt, hour);
          people.bodies.push(...rider.bodies);
        }
      };
    }
    return Object.assign(people, { inRooms: true }, houseVisibility(plan)); // the rooms' lamps light them
  });
}

/**
 * Those who work behind the counters of the houses, as posts of `createPosts` where the houses stand.
 *
 * @param {HouseWithPeople[]} houses
 * @returns {object[]}
 */
export function housePosts(houses) {
  return houses.flatMap(({ plan, staff = [] }) => {
    if (!staff.length) return [];
    const { turn, y, rooms } = readBuilding(plan),
      put = placesOf(plan);
    return staff.map(({ storey = 0, spots, yaw = 0, ...post }) => ({
      ...{ at: BEHIND_COUNTER, minutes: STAYS, ...post },
      y: y + rooms.find(room => room.storey === storey).y,
      spots: spots.map(([x, z, own = yaw, ...hands]) => [...put(x, z), own + turn, ...hands]),
    }));
  });
}

/**
 * Those in one house, there from the first: for a page that shows it by itself.
 *
 * @param {object} plan Its plan. @param {object[]} rows Who is in it (`peopleIndoors`).
 * @param {{ hour?: number, seed?: number, floors?: Map<number, object[]> }} [options] Share one empty `floors` map between calls for one plan.
 * @returns {object[]} `movers` of a world's people, one for each storey.
 */
export const standHousePeople = (plan, rows, options) => atOnce(standHousePeopleInSteps(plan, rows, options));

/** Place every storey before showing the house, with pauses for the loading page.
 * @param {Parameters<typeof standHousePeople>} args
 * @returns {Generator<void, object[]>}
 */
export function* standHousePeopleInSteps(...args) {
  const [plan, rows, { hour = 12, seed = 7, floors = new Map() } = {}] = args;
  const gate = houseVisibility(plan);
  const movers = [];
  const storeys = yield* readIndoorsInSteps(readBuilding(plan), rows, { seed });
  for (const storey of storeys) {
    yield;
    const { seen, posts, ...options } = floorPeople(floors, storey);
    const people = yield* createPlacePeopleInSteps({ ...options, hour });
    const together = [people, ...(posts?.length ? [createPosts({ posts, heightAt: options.heightAt, hour, seed })] : [])];
    for (const mover of together) movers.push({ ...mover, seen, ...gate });
  }
  return movers;
}
