/**
 * The rounds of a town's trams and buses: which lanes one goes by, where it stops, and what goes there. Pure arithmetic on a plan and
 * its lanes; `street-traffic.js` drives them.
 *
 * ```js
 * const { plan } = planQuarter({ seed: 7 }),
 *   net = streetLanes(plan),
 *   round = wideRound(net, junctionsAlong(plan, plan.legs[0].line));
 * const stops = stopsOn(net, round, ROUND_KINDS.bus.length);
 * // `createStreetTraffic({ rounds: [{ kind: ROUND_KINDS.bus, count: 3, round, stops }] })` sends three of them round
 * ```
 *
 * @level place
 * @need the round of a tram or a bus through a town, and its stops
 * @module
 */

import { TRAM } from '../../geometry/vehicles/vehicle-kinds.js';
import { roundThrough } from './street-lanes.js';

const BEFORE_LIGHTS = 2.5, // metres a stop lies before the line one halts at
  ROOM = 8; // metres a street has to be longer than what stops in it

/** What goes on a round, as {@link motion/towns/street-traffic!createStreetTraffic createStreetTraffic} takes it. */
export const ROUND_KINDS = Object.freeze({
  tram: Object.freeze({ name: 'tram', length: TRAM.length, width: 2.4, gains: 1, brakes: 1.2, pace: 9.5 }),
  bus: Object.freeze({ name: 'bus', length: 11.95, width: 2.55, gains: 1, brakes: 1.5, pace: 11 }),
});

/**
 * The junctions that one line of streets passes, from its beginning to its end.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} plan The plan.
 * @param {number | string} line The line's own mark on its legs.
 * @returns {number[]} The junctions' numbers.
 */
export function junctionsAlong(plan, line) {
  const legs = plan.legs.filter(leg => leg.line === line);
  return [legs[0].from, ...legs.map(leg => leg.to)];
}

/**
 * The round through some junctions, taken the way about on which it turns to the left, over the wide bends where one drives on the right.
 *
 * @param {ReturnType<typeof import('./street-lanes.js').streetLanes>} net The lanes.
 * @param {number[]} corners The junctions' numbers, in order either way about.
 * @returns {{ lanes: number[], links: number[] }} The round.
 */
export function wideRound(net, corners) {
  const lefts = ({ links }) => links.filter(id => net.links[id].turn === 'left').length,
    [one, other] = [corners, corners.toReversed()].map(nodes => roundThrough(net, nodes));
  return lefts(one) >= lefts(other) ? one : other;
}

/**
 * Stops before the lights of a round's streets, where those are long enough.
 *
 * @param {ReturnType<typeof import('./street-lanes.js').streetLanes>} net The lanes.
 * @param {{ lanes: number[] }} round The round.
 * @param {number} length How long what stops there is, metres.
 * @param {number} [every=2] One in so many streets has a stop.
 * @returns {Map<number, number>} Metres along its lane where the front halts, by the lane's number.
 */
export function stopsOn(net, round, length, every = 2) {
  const stops = new Map();
  round.lanes.forEach((id, i) => {
    if (i % every === 0 && net.lanes[id].stop > length + ROOM) stops.set(id, net.lanes[id].stop - BEFORE_LIGHTS);
  });
  return stops;
}
