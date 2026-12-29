/**
 * Vehicles that go along lines of a map, one way each, and come again from its beginning: over a bridge, along a quay or a road seen from afar, a tram with its
 * stops. No plan of streets, lanes or lights is asked for; `createStreetTrafficView` draws them as it does a town's traffic. Whoever goes along one line goes as the one ahead of
 * him does, so none runs into another, and where all are is worked out from the time alone.
 *
 * ```js
 * const over = [[0, 0], [400, 30]],
 *   traffic = createLineTraffic({
 *     lines: [
 *       { line: over, out: 2, kinds: ['tram'], every: 90, stops: [60, 340] },
 *       { line: over, out: 6, kinds: ['saloon', 'taxi', 'van'], every: 5, pace: 9 }, // the lane beside it
 *       { line: [...over].reverse(), out: 6, kinds: ['saloon', 'taxi'], every: 6, pace: 9 }, // and the one that comes back
 *     ],
 *     seed: 4,
 *   });
 * traffic.update(1 / 60, 12.5); // each frame, the seconds that have passed
 * traffic.vehicles.length; // for `createStreetTrafficView({ fleet, traffic, heightAt })`
 * ```
 *
 * @level place
 * @need cars, buses or trams that drive along a road, a bridge or a quay of a map, without a street plan
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { TRAM, vehicleKind } from '../../geometry/vehicles/vehicle-kinds.js';
import { ROUND_KINDS } from './street-rounds.js';

const LEAST_GAP = 0.45, // of the time from one to the next: how near two may come to each other
  BRAKES = 0.35; // metres a second and second from which its brake lights burn

/**
 * A lane of such a road.
 * @typedef {object} TrafficLine
 * @property {number[][]} line `[x, z]`, metres, the way it is driven.
 * @property {number} [out=0] Metres to the right of the line at which it is driven.
 * @property {(string | object)[]} kinds What drives here, by name (`VEHICLE_KINDS`, a world's own, `tram` or `bus`), each as often as it is named.
 * @property {number} [every=8] Seconds from one to the next, on average.
 * @property {number} [pace] Metres a second; what is usual for the slowest of its kinds if not given.
 * @property {number[]} [stops=[]] Metres along it at which all stop. @property {number} [stay=16] Seconds they stand there.
 */

// Where one who sets out at 0 s is after `t` seconds, and how fast: standing at each stop, gaining pace and losing it about it.
function timetable({ length, pace, stops, stay, gains, brakes }) {
  const marks = [0, ...stops.filter(at => at > 0 && at < length).sort((a, b) => a - b), length],
    legs = [];
  let from = 0;
  for (let i = 1; i < marks.length; i++) {
    const long = marks[i] - marks[i - 1],
      starts = i > 1, // from a stand
      ends = i < marks.length - 1, // to one
      top = Math.min(pace, Math.sqrt((2 * long) / ((starts ? 1 / gains : 0) + (ends ? 1 / brakes : 0) || 1e-9))),
      up = starts ? top / gains : 0,
      down = ends ? top / brakes : 0,
      on = Math.max(0, (long - (top * up) / 2 - (top * down) / 2) / top);
    legs.push({ from, at: marks[i - 1], top, up, on, down, starts });
    from += up + on + down + (ends ? stay : 0);
  }
  const whole = from;
  function at(t, into) {
    let leg = legs[0];
    for (let i = 1; i < legs.length && legs[i].from <= t; i++) leg = legs[i];
    const { top, up, on, down } = leg,
      gone = t - leg.from;
    into.gains = 0;
    if (gone < up) {
      into.v = gains * gone;
      into.s = leg.at + (gains * gone * gone) / 2;
      into.gains = gains;
    } else if (gone < up + on) {
      into.v = top;
      into.s = leg.at + (top * up) / 2 + top * (gone - up);
    } else {
      const left = Math.max(0, up + on + down - gone);
      into.v = brakes * left;
      into.s = leg.at + (top * up) / 2 + top * on + (top * down) / 2 - (brakes * left * left) / 2;
      into.gains = left > 0 ? -brakes : 0;
    }
    return into;
  }
  return { whole, at };
}

/**
 * Sets them going.
 *
 * @param {object} o
 * @param {readonly TrafficLine[]} o.lines The lanes.
 * @param {number} [o.seed=0] Who comes after whom, and how far behind.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.list] The world's own list of kinds, where a page has more than one world.
 * @returns {{ vehicles: object[], update: (dt: number, seconds: number) => void, behind: (vehicle: object, metres: number, out: object) => object, names: string[] }} What
 *   `createStreetTrafficView` asks of a traffic: `vehicles` as `createStreetTraffic` has them, `behind` a place on the way of one, so many metres behind its front; and
 *   `names`, the kinds a fleet needs for them (`orderVehicles`).
 */
export function createLineTraffic({ lines, seed = 0, list }) {
  const random = mulberry32(seed + 5077),
    vehicles = [],
    now = { s: 0, v: 0, gains: 0 };
  for (const { line, out = 0, kinds, every = 8, stops = [], stay = 16, ...told } of lines) {
    const rows = kinds.map(kind => {
        if (ROUND_KINDS[kind]) return ROUND_KINDS[kind];
        const row = vehicleKind(kind, list);
        if (!row.street) throw new RangeError(`"${kind}" is no kind of vehicle that drives in streets`);
        return { name: kind, ...row.street };
      }),
      ends = line.map(([x, z]) => ({ x, z, at: 0 }));
    for (let i = 1; i < ends.length; i++) ends[i].at = ends[i - 1].at + Math.hypot(ends[i].x - ends[i - 1].x, ends[i].z - ends[i - 1].z);
    const longest = Math.max(...rows.map(({ length }) => length)),
      run = timetable({
        length: ends.at(-1).at + longest, // until the last of it is off the line
        pace: told.pace ?? Math.min(...rows.map(({ pace }) => pace)),
        ...{ stops, stay, gains: Math.min(...rows.map(({ gains }) => gains)), brakes: Math.min(...rows.map(({ brakes }) => brakes)) },
      }),
      count = Math.max(1, Math.floor(run.whole / every)),
      way = { ends, ...run, round: Math.max(run.whole, count * every) };
    for (let i = 0; i < count; i++)
      vehicles.push({
        ...{ id: vehicles.length, kind: rows[Math.floor(random() * rows.length)], way },
        late: (i + (random() - 0.5) * (1 - LEAST_GAP)) * every,
        ...{
          s: 0,
          v: 0,
          travelled: 0,
          aside: out + (rows[0] === ROUND_KINDS.tram ? 0 : (random() - 0.5) * 0.24),
          braking: false,
          turning: null,
        },
      });
  }

  function behind({ way: { ends }, s }, metres, into) {
    const at = s - metres;
    let i = 1;
    while (i < ends.length - 1 && ends[i].at < at) i++;
    const [a, b] = [ends[i - 1], ends[i]],
      long = b.at - a.at || 1,
      share = (at - a.at) / long; // before its beginning and past its end the line goes straight on
    into.dx = (b.x - a.x) / long;
    into.dz = (b.z - a.z) / long;
    into.x = a.x + (b.x - a.x) * share;
    into.z = a.z + (b.z - a.z) * share;
    return into;
  }

  return {
    vehicles,
    behind,
    names: [...new Set(vehicles.flatMap(({ kind }) => (kind.name === 'tram' ? TRAM.cars.map(({ name }) => name) : [kind.name])))],
    update(_dt, seconds) {
      for (const vehicle of vehicles) {
        const { round, at } = vehicle.way,
          since = (((seconds + vehicle.late) % round) + round) % round;
        at(Math.min(since, vehicle.way.whole), now);
        vehicle.s = now.s;
        vehicle.v = now.v;
        vehicle.travelled = now.s;
        vehicle.braking = now.gains < -BRAKES || now.v === 0;
      }
    },
  };
}
