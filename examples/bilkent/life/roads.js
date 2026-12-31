/**
 * What drives on the campus: the roads of the map as they are driven, the makes one meets there, and the shuttle on its ring.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { planRoads } from 'roamwright/geometry/maps/road-plan.js';
import { drivenKinds } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { createRoadLife } from 'roamwright/motion/towns/road-life.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { ROUND_KINDS } from 'roamwright/motion/towns/street-rounds.js';
import { avenueSignals, linesAtLights } from '../center/junctions.js';
import { POINTS } from '../data/map.js';
import { homeCar } from '../lojmans/people.js';
import { ROUND_ROADS, roadSheet } from '../outskirts.js';
import { CIRCUIT, ringStops } from '../stops.js';

const SEEN = [-560, -1990, 1412, 730], // to the far ends of the avenue and its arms
  WEST = /^1606/, // whose cars turn off behind the trees at its end, before the small ring there
  DORMITORIES = /^160[78]/, // between which there is always something under way
  AVENUE = /Cadde/, // two lanes each way with a median between them
  PACE = { boulevard: 13.5, avenue: 10.5, street: 7.5, crossing: 4.2 }, // metres a second: forty an hour, as the signs say, fifty past the gate, and slower between the houses
  // how often each is met: small cars and saloons most, a yellow taxi, the minibus of a department, now and then a delivery or a bus of the city
  MET = { hatch: 9, saloon: 8, estate: 1.5, tall: 5, taxi: 2, van: 1.6, lorry: 0.25, bus: 0.6 };

/** The roads as they are driven: the campus's own, and the avenue past its two gates to the lights. */
export const driven = planRoads({
  roads: ROUND_ROADS.filter(({ isLane, isDrive, isOneWay, name }) => !isLane && !isDrive && !(isOneWay && WEST.test(name))).map(
    ({
      name = '',
      line,
      width,
      isOneWay,
      isAvenue: isPast,
      arm,
      aside,
      lanes = isOneWay && width <= (isPast ? 6 : 6.9) ? 1 : undefined,
    }) => {
      const isAvenue = isPast || AVENUE.test(name);
      // a way round of one lane is no wider than its bends ask for
      return {
        line,
        width,
        isOneWay,
        lanes,
        aside,
        pace: PACE[isPast ? 'boulevard' : isAvenue ? 'avenue' : 'street'],
        rank: isAvenue ? 3 : 2,
        ...(DORMITORIES.test(name) && width < 7 && { drawn: 3 }),
        ...(arm && { joins: 3.2 }),
      };
    },
  ),
  within: SEEN,
  near: 4, // the roads between the dormitories end a step short of those they come from
  leadsOn: ([x, z]) => (x < -390 && z < -410) || (x > 480 && z < -1250), // and every arm past the gate goes on into the town
  lines: linesAtLights(ROUND_ROADS),
  slows: readMapLine(POINTS.crossings).map(([x, z]) => ({ x, z, pace: PACE.crossing, long: 5 })),
});
// the city's buses go straight on wherever they can, as a line does
const kinds = [...drivenKinds(), { ...ROUND_KINDS.bus, keepsOn: true }]
  .filter(({ name }) => MET[name])
  .map(kind => ({ ...kind, often: MET[kind.name] }));

/** The lights of the avenue, by which its cars go and its lamps show. */
export const lights = createSignals(avenueSignals);

/** Whose plates they bear: nearly all of Ankara, a few of Istanbul and Izmir; letters the country's plates have. */
export const HABITS = {
  cabWord: 'TAKSİ',
  cabPlate: '06 T ####',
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
    signals: lights,
    isRoad: ([x, z]) => roadSheet().isOnRoad(x, z),
    count: 76,
    kinds,
    homes: [{ ...homeCar, kind: kinds.find(({ name }) => name === 'hatch') }],
    line: { line: CIRCUIT, stops: ringStops, count: 4, right: 1.85 },
    heightAt,
    onFoot,
    seed: 1,
  });
