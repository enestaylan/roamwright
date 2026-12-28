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
import { STOP_FORM } from '../../geometry/towns/street-stop.js';
import { roundThrough, streetLanes } from './street-lanes.js';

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

const BEHIND_FRONT = 5; // metres from the front of what halts back to the middle of the shelter

/**
 * The stops of some rounds as things on the pavement, for the `stands` of `planQuarter` and `planFittings`: a stop where two rounds halt is there once.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} plan The plan.
 * @param {ReturnType<typeof import('./street-lanes.js').streetLanes>} [net] Its lanes.
 * @param {{ stops: Map<number, number> }[]} [rounds] The rounds, `quarterRounds` unless told.
 * @param {import('../../geometry/towns/street-stop.js').StopForm} [form] How the stops are made.
 * @returns {{ kind: 'stop', leg: number, side: number, s: number }[]} One for each, before the front of what halts there.
 */
export function roundStops(plan, net = streetLanes(plan), rounds = quarterRounds(plan, net), form = {}) {
  const { long = STOP_FORM.long } = form,
    made = new Map();
  for (const { stops } of rounds)
    for (const [id, at] of stops) {
      const { leg, reversed, offset, length } = net.lanes[id],
        { sections, aside = 0 } = plan.legs[leg],
        [begins, ends] = [sections[0].s, sections.at(-1).s],
        along = ((at - BEHIND_FRONT) * (ends - begins)) / length,
        side = offset + aside > 0 ? 1 : -1;
      made.set(`${leg},${side}`, { kind: 'stop', leg, side, s: reversed ? ends - along : begins + along, ...form, long });
    }
  return [...made.values()];
}

/**
 * The rounds of a quarter as `planQuarter` lays it, with a quay in front, one avenue along it and one that leads away from the water: the trams go along the
 * quay and back by the avenue, the buses along the other avenue and round one side of the quarter.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} plan The plan.
 * @param {ReturnType<typeof import('./street-lanes.js').streetLanes>} net Its lanes.
 * @param {{ trams?: number, buses?: number }} [counts] How many go on each: two trams and three buses unless told; with 0 there is no such round.
 * @returns {{ kind: object, count: number, round: object, stops: Map<number, number> }[]} For `createStreetTraffic`; empty where the plan has no such
 *   streets. The trams' comes first, if there is one.
 */
export function quarterRounds(plan, net, { trams = 2, buses = 3 } = {}) {
  const lineOf = (kind, back) =>
      plan.legs.find(({ kind: is, way: { pts } }) => {
        const [a, b] = [pts[0], pts.at(-1)];
        return is === kind && Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) === back;
      })?.line,
    lines = [lineOf('quay', false), lineOf('avenue', false), lineOf('avenue', true)];
  if (lines.includes(undefined)) return [];
  const [quay, avenue, away] = lines.map(line => junctionsAlong(plan, line)),
    shared = quay.filter(node => plan.nodes[node].legs.length > 2),
    middle = away.find(node => avenue.includes(node)),
    going = ({ name }, count, corners) => {
      const kind = ROUND_KINDS[name],
        round = wideRound(net, corners);
      return { kind, count, round, stops: stopsOn(net, round, kind.length) };
    };
  return [
    ...(trams ? [going(ROUND_KINDS.tram, trams, [shared[0], shared.at(-1), avenue.at(-1), avenue[0]])] : []),
    ...(buses ? [going(ROUND_KINDS.bus, buses, [away[0], quay.at(-1), avenue.at(-1), middle])] : []),
  ];
}
