/**
 * Flocks and herds that keep to their places, in a pen, a fold, a paddock or a pasture: each beast grazes, looks up, lies down and now and then
 * moves a pace or two within the room it has, on a round of its own (motion/herds/crowd-herd.js). The beasts of many pens are gathered into a few crowds,
 * which a crowd registry draws as herds (rendering/people/crowd-register.js). Arithmetic only.
 *
 * ```js
 * const pen = looseHerd([[1, 2, 0.4, 0x6b4a30], [5, 3, 2.1, 0x2e2620]], { x: 100, z: -50 }, mulberry32(2)); // x, z, the way each faces, its coat
 * const [flock] = penFlocks([pen]);
 * ```
 *
 * @level place
 * @need sheep in a fold and cows in a pasture that graze and move a few steps
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { restLying } from './crowd-herd.js';
import { walkRound } from '../crowds/crowd-routine.js';

const STAY = [16, 55], // seconds at each of its spots: the least and the most
  SPOTS = [2, 4],
  GRAZING = 0.45, // of its halts after the first, how many it spends with its head down as it does that one,
  LYING = 0.5, // and of the others, how many lying
  PACE = 0.7, // metres a second from one spot to the next
  SQUARE = 480; // metres: the pens of such a square of the land are one crowd

/**
 * The round of a beast that keeps to its place.
 * @param {() => number} random A repeatable stream.
 * @param {number[]} beast `[x, z, yaw, size, coat]`: metres, radians, its size against its build's and its coat's colour (sRGB hex).
 * @param {number} roam How far from its place it goes, metres.
 * @returns {object} A crowd member (`walkRound`), with its `coat`.
 */
export function penRound(random, [x, z, yaw, size, coat], roam) {
  const spots = SPOTS[0] + Math.floor(random() * (SPOTS[1] - SPOTS[0])),
    turn = random() * TAU,
    stops = [];
  for (let i = 0; i < spots; i++) {
    const a = turn + ((i + 0.7 * random()) * TAU) / spots,
      far = roam * (0.35 + 0.65 * random());
    stops.push({ x: x + Math.cos(a) * far, z: z + Math.sin(a) * far, w: STAY[0] + random() * (STAY[1] - STAY[0]), yaw: undefined });
  }
  stops[0].yaw = yaw;
  const round = walkRound(stops, PACE, { rng: random, size, spread: 0 });
  round.legs.forEach((leg, i) => (leg.graze = i === 0 || random() < GRAZING));
  round.coat = coat;
  return restLying(round, LYING);
}

/**
 * A loose herd as one pen of `penFlocks`: beasts at given spots about a middle, each turned a little from the way it is said to face and
 * a little larger or smaller than the next.
 * @param {number[][]} spots `[x, z, yaw, coat]` each: metres from the middle, radians, its coat's colour (sRGB hex).
 * @param {{ x: number, z: number }} middle Metres.
 * @param {() => number} random A repeatable stream.
 * @param {{ turn?: number, size?: number[] }} [options] The most each is turned, radians, and the least and the spread of their sizes.
 * @returns {{ x: number, z: number, animals: number[][] }} The pen, where its first beast stands.
 */
export function looseHerd(spots, middle, random, { turn = 0.61, size = [0.88, 0.19] } = {}) {
  const animals = spots.map(([x, z, yaw, coat]) => [
    ...[middle.x + x, 0, middle.z + z],
    yaw + random() * 2 * turn - turn,
    size[0] + random() * size[1],
    coat,
  ]);
  return { x: animals[0][0], z: animals[0][2], animals };
}

/**
 * The crowds the beasts of a land's pens make.
 * @param {Array<{ x: number, z: number, animals: number[][] }>} pens Each pen's middle and its beasts, `[x, y, z, yaw, size, coat]`.
 * @param {{ roam?: number, reach?: number }} [options] How far each beast goes from its place, and how far off a pen is still drawn, metres.
 * @returns {Array<{ list: object[], x: number, z: number, range: number }>} Each crowd's members, its middle, and how far from it it is drawn.
 */
export function penFlocks(pens, { roam = 0.4, reach = 260 } = {}) {
  const squares = new Map();
  for (const pen of pens) {
    const key = Math.floor(pen.x / SQUARE) + ':' + Math.floor(pen.z / SQUARE);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(pen);
  }
  return Array.from(squares.values(), near => {
    const random = mulberry32(Math.round(near[0].x * 7 + near[0].z * 13)),
      beasts = near.flatMap(pen => pen.animals),
      x = near.reduce((sum, pen) => sum + pen.x, 0) / near.length,
      z = near.reduce((sum, pen) => sum + pen.z, 0) / near.length;
    return {
      list: beasts.map(([ax, , az, yaw, size, coat]) => penRound(random, [ax, az, yaw, size, coat], roam)),
      x,
      z,
      range: reach + Math.max(0, ...beasts.map(([ax, , az]) => Math.hypot(ax - x, az - z))),
    };
  });
}
