/**
 * What drives on the campus: the roads of the map as they are driven, the makes one meets there, and the shuttle on its ring.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { planRoads } from 'roamwright/geometry/maps/road-plan.js';
import { drivenKinds } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { createRoadLife } from 'roamwright/motion/towns/road-life.js';
import { POINTS } from '../data/map.js';
import { ROUND_ROADS, roadSheet } from '../outskirts.js';
import { RING, STOPS } from '../stops.js';

const SEEN = [-560, -1130, 640, 730], // as far as one sees a car from the campus and from the staff's houses
  WEST = /^1606/, // whose cars turn off behind the trees at its end, before the small ring there
  DORMITORIES = /^160[78]/, // between which there is always something under way
  AVENUE = /Cadde/, // two lanes each way with a median between them
  PACE = { avenue: 10.5, street: 7.5, crossing: 4.2 }, // metres a second: forty an hour, as the signs say, and slower between the houses
  // how often each is met: small cars and saloons most, a yellow taxi, the minibus of a department, now and then a delivery
  MET = { hatch: 9, saloon: 8, estate: 1.5, tall: 5, taxi: 2, van: 1.6, lorry: 0.25 };

const driven = planRoads({
  roads: ROUND_ROADS.filter(({ isLane, isOneWay, name }) => !isLane && !(isOneWay && WEST.test(name))).map(
    ({ name = '', line, width, isOneWay }) => {
      const isAvenue = AVENUE.test(name);
      // a way round of one lane is no wider than its bends ask for
      return {
        line,
        width,
        isOneWay,
        ...(isOneWay && width < 7 && { lanes: 1 }),
        pace: isAvenue ? PACE.avenue : PACE.street,
        rank: isAvenue ? 3 : 2,
        ...(DORMITORIES.test(name) && width < 7 && { drawn: 3 }),
      };
    },
  ),
  within: SEEN,
  near: 4, // the roads between the dormitories end a step short of those they come from
  leadsOn: ([x, z]) => x < -390 && z < -410,
  slows: readMapLine(POINTS.crossings).map(([x, z]) => ({ x, z, pace: PACE.crossing, long: 5 })),
});
const kinds = drivenKinds()
  .filter(({ name }) => MET[name])
  .map(kind => ({ ...kind, often: MET[kind.name] }));

/** Whose plates they bear: nearly all of Ankara, a few of Istanbul and Izmir; letters the country's plates have. */
export const HABITS = {
  plates: [
    '06 ??? ##',
    '06 ?? ###',
    '06 ??? ##',
    '06 ?? ###',
    '06 ??? ##',
    '06 ?? ###',
    '34 ??? ##',
    '06 ??? ##',
    '35 ?? ###',
    '06 ?? ###',
  ],
  letters: 'ABCDEFGHIJKLMNOPRSTUVYZ',
};

/**
 * Sets all of it going.
 *
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @param {() => Iterable<object>} [onFoot] Whoever is about.
 * @returns {ReturnType<typeof createRoadLife>}
 */
export const startRoads = (heightAt, onFoot) =>
  createRoadLife({
    roads: driven,
    isRoad: ([x, z]) => roadSheet().isOnRoad(x, z),
    count: 82,
    kinds,
    line: { line: RING, stops: STOPS, count: 4, right: 1.85 },
    heightAt,
    onFoot,
    seed: 4,
  });
