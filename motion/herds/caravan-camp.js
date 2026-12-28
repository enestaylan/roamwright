/**
 * The beasts of a caravans' camp by a road: the camp's herd at graze on the open ground to the road's side, a file of pack beasts that
 * walks out along the road, halts a while and comes back, and the places the camp's dogs keep to. Every beast is a crowd member on a
 * timed round (motion/crowds/crowd-routine.js), for a crowd registry to draw. Arithmetic only, worker-safe.
 *
 * ```js
 * const at = (along, across) => [across, along], // the camp's road runs south from the origin
 *   { herd, file } = caravanCamp(mulberry32(7), { at, roads: [[[0, 100], [0, 600]]] });
 * herd.list.length + file.list.length; // the members of two crowds
 * ```
 *
 * @level place
 * @need a caravans' camp with its herd, and a caravan that goes out along the road and comes back
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { along, wayThrough } from '../../math/plane/ways.js';
import { walkRound } from '../crowds/crowd-routine.js';
import { grazeHerd } from './herd-graze.js';

/** A caravans' camp when a caller gives nothing else: metres, seconds, and shares of a beast's own size. */
export const CARAVAN_CAMP_DEFAULTS = Object.freeze({
  /** The herd: the fewest beasts and one more than the most, metres out along the road and to its side, sizes, and the share of young. */
  herd: Object.freeze({ count: [9, 15], along: [118, 160], across: [12, 44], size: 0.92, spread: 0.14, young: 0.2 }),
  /** The caravan: its beasts, metres from one to the next, how far they walk, seconds they halt, and metres out at which they set off. */
  file: Object.freeze({ count: 7, gap: 4.4, reach: 380, wait: [70, 160], from: 112, size: 0.94, spread: 0.1, speed: 1.3 }),
  /** Where dogs keep: metres out along the road, metres to its side, how many, and how far each goes about. */
  dogs: Object.freeze([
    [38, 6, 2, 4],
    [62, -6, 2, 4],
    [86, 5, 1, 4],
  ]),
});

const NEAR_ROAD = 120, // metres within which a road is near enough for a caravan to take it
  MOST_POINTS = 60, // of a road that it follows
  OPEN_COUNTRY = [110, 220, 330, 440]; // metres out at which its way has points where no road is near

/**
 * The way a caravan takes from where it stands: along the road that passes nearest, away from the place it leaves, or straight on
 * where no road comes near.
 * @param {number[][][]} roads The roads, each a line of `[x, z]` points, metres.
 * @param {object} start
 * @param {number[]} start.from `[x, z]` where it stands, metres.
 * @param {number[]} start.heading `[x, z]`, the unit way it goes where no road is near.
 * @param {number[]} [start.leaving=start.from] `[x, z]` the middle of the place it leaves behind it, metres.
 * @returns {number[][]} Its way, `[x, z]` points from where it stands.
 */
export function caravanWay(roads, { from, heading, leaving = from }) {
  let nearest = null,
    least = NEAR_ROAD ** 2;
  for (const road of roads)
    for (const [i, [x, z]] of road.entries()) {
      const gap = (x - from[0]) ** 2 + (z - from[1]) ** 2;
      if (gap < least) [least, nearest] = [gap, { road, i }];
    }
  if (!nearest) return [from, ...OPEN_COUNTRY.map(out => [from[0] + heading[0] * out, from[1] + heading[1] * out])];
  const { road, i } = nearest,
    [x, z] = road[i],
    next = road[Math.min(road.length - 1, i + 1)],
    outward = (next[0] - x) * (x - leaving[0]) + (next[1] - z) * (z - leaving[1]) > 0,
    onward = outward ? road.slice(i) : road.slice(0, i + 1).reverse();
  return [from, ...onward.slice(0, MOST_POINTS - 1)];
}

/**
 * A file that walks along a way, halts, and comes back: each member goes from its place in the file at the near halt to its place at the
 * far one, all of them walking the same time, so that the file keeps its spacing out and back and stands in it at both halts.
 * @param {() => number} random A repeatable stream.
 * @param {number[][]} line The way, `[x, z]` points, metres.
 * @param {object} [options] What differs from `CARAVAN_CAMP_DEFAULTS.file`: `count`, `gap` and `reach` in metres, `wait` the least and the
 *   most seconds of a halt, `speed` in metres a second, `size` and `spread` of the beasts.
 * @returns {object[]} Crowd members (`walkRound`), the leader first.
 */
export function walkInFile(random, line, options = {}) {
  const { count, gap, reach, wait, speed, size, spread } = { ...CARAVAN_CAMP_DEFAULTS.file, ...options },
    way = wayThrough(line),
    share = random(),
    halts = [lerp(...wait, random()), lerp(...wait, random())],
    halt = (distance, w) => {
      const { x, z, i } = along(way, distance, {});
      return { i, stop: { x, z, w } };
    };
  return Array.from({ length: count }, (_, k) => {
    const first = halt((count - 1 - k) * gap, halts[0]), // the leader stands furthest out, at the head of the file
      last = halt(reach - k * gap, halts[1]),
      between = line.slice(first.i + 1, last.i + 1).map(([x, z]) => ({ x, z, w: 0 })),
      round = walkRound([first.stop, ...between, last.stop], speed, { rng: random, size, spread, retrace: true });
    round.ph = share * round.T;
    return round;
  });
}

/**
 * A herd at graze to one side of a road or to both, clear of the road itself.
 * @param {() => number} random A repeatable stream.
 * @param {(along: number, across: number) => number[]} at The ground `[x, z]` so many metres along the road and to its side.
 * @param {object} [options] What differs from `CARAVAN_CAMP_DEFAULTS.herd`: `count` the fewest and one more than the most, `along` and
 *   `across` the least and the most metres, `size`, `spread`, `young` the share that are; and `side`, 1 or -1 to keep to that side, 0 for both.
 * @returns {object[]} Crowd members (`grazeHerd`).
 */
export function roadsideHerd(random, at, options = {}) {
  const { count, along: out, across, side = 0, size, spread, young } = { ...CARAVAN_CAMP_DEFAULTS.herd, ...options },
    beasts = count[0] + Math.floor(random() * (count[1] - count[0])),
    [x, z] = at((out[0] + out[1]) / 2, 0),
    [x0, z0] = at(0, 0),
    [x1, z1] = at(0, 1),
    beside = (px, pz) => (px - x0) * (x1 - x0) + (pz - z0) * (z1 - z0);
  return grazeHerd(random, {
    ...{ count: beasts, x, z, size, spread, young },
    draw(next, spot) {
      const on = lerp(...out, next());
      [spot.x, spot.z] = at(on, (side || (next() < 0.5 ? -1 : 1)) * lerp(...across, next()));
    },
    inside: (px, pz) => Math.abs(beside(px, pz)) >= across[0] && (!side || beside(px, pz) * side > 0),
  });
}

/**
 * The beasts of one camp.
 * @param {() => number} random A repeatable stream.
 * @param {object} camp
 * @param {(along: number, across: number) => number[]} camp.at The ground `[x, z]` so many metres out along the camp's road and to its
 *   side (a town gate's: `gateApproach`, geometry/towns/town-frame.js).
 * @param {number[][][]} [camp.roads=[]] The land's roads, each a line of `[x, z]` points, metres.
 * @param {number[]} [camp.leaving] `[x, z]` the middle of the town the caravan leaves behind it.
 * @param {number} [camp.side=0] The side of the road the herd keeps to, 1 or -1, or 0 for both.
 * @param {{ herd?: object, file?: object, dogs?: number[][] }} [options] What differs from `CARAVAN_CAMP_DEFAULTS`, part by part.
 * @returns {{ herd: { list: object[], x: number, z: number }, file: { list: object[], x: number, z: number }, dogs: number[][] }} The two crowds'
 *   members and where each is told to be, and the dogs' spots, `[x, z, count, reach]` (`beastsAbout`, motion/herds/crowd-beasts.js).
 */
export function caravanCamp(random, { at, roads = [], leaving, side = 0 }, options = {}) {
  const herd = { ...CARAVAN_CAMP_DEFAULTS.herd, ...options.herd },
    file = { ...CARAVAN_CAMP_DEFAULTS.file, ...options.file },
    beasts = roadsideHerd(random, at, { ...herd, side }),
    from = at(file.from, 0),
    ahead = at(file.from + 1, 0),
    line = caravanWay(roads, { from, heading: [ahead[0] - from[0], ahead[1] - from[1]], leaving }),
    [x, z] = at(herd.along[0], 0);
  return {
    herd: { list: beasts, x, z },
    file: { list: walkInFile(random, line, file), x: from[0], z: from[1] },
    dogs: (options.dogs ?? CARAVAN_CAMP_DEFAULTS.dogs).map(([out, across, ...kept]) => [...at(out, across), ...kept]),
  };
}
