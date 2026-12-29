/**
 * What drives on the campus: the roads of the map as they are driven, the makes one meets there, and the shuttle on its ring.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { planRoads } from 'roamwright/geometry/maps/road-plan.js';
import { drivenKinds } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { createRoadLife } from 'roamwright/motion/towns/road-life.js';
import { POINTS, ROADS } from '../data/map.js';
import { RING, STOPS } from '../stops.js';

const GROUND = [-415, -393, 415, 411], // the ground there is, less the junctions that its edges cut through
  AVENUE = /Cadde/, // two lanes each way with a median between them
  PACE = { avenue: 10.5, street: 7.5, crossing: 4.2 }, // metres a second: forty an hour, as the signs say, and slower between the houses
  // how often each is met: small cars and saloons most, a yellow taxi, the minibus of a department, now and then a delivery
  MET = { hatch: 9, saloon: 8, estate: 1.5, tall: 5, taxi: 2, van: 1.6, lorry: 0.25 };

const driven = planRoads({
  roads: ROADS.filter(({ isLane }) => !isLane).map(({ name = '', line, width, isOneWay }) => {
    const isAvenue = AVENUE.test(name);
    return { line: readMapLine(line), width, isOneWay, pace: isAvenue ? PACE.avenue : PACE.street, rank: isAvenue ? 3 : 2 };
  }),
  within: GROUND,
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
  createRoadLife({ roads: driven, count: 30, kinds, line: { line: RING, stops: STOPS, count: 3, right: 1.85 }, heightAt, onFoot, seed: 4 });
