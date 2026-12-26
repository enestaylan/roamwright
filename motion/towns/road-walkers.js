/**
 * People about a small place, planned from its roads alone: most go along a road, some with a load, stop on their way or go in at a door,
 * and come back; some stand and talk at the roadside. For a town with squares, wells and stalls there is `planTownsfolk`.
 *
 * ```js
 * const people = planRoadWalkers({ count: 20, roads: [{ line: [[-50, 0], [50, 0]], width: 6 }], random: mulberry32(7) });
 * crowds.addCrowd(people, { tones: [0x8c4b3a, 0x4c6c7c], x: 0, z: 0, range: 300, kind: 'city' });
 * ```
 *
 * @level part
 * @module
 */
import { spacedCurve } from '../../math/plane/curve.js';
import { TAU } from '../../math/numbers/scalar.js';
import { gatherCompanions } from '../crowds/crowd-companions.js';
import { seedAt } from '../crowds/crowd-gather.js';
import { walkRound } from '../crowds/crowd-routine.js';

const TALKERS = 0.12, // the share that stands and talks, in pairs
  APART = 1.15, // metres between the two of a pair
  KNOT_ROOM = 12, // and from one pair to the next
  TOGETHER = { sizes: [0.62, 0.28, 0.07, 0.03], apart: 0.85 }, // most walk alone: a street of few people is no procession
  LOADED = 0.18, // of those who walk
  STEP = 6; // metres between two points of a way, so that it follows the road's bends

/**
 * @param {object} options
 * @param {number} options.count How many people.
 * @param {{ line: number[][], width?: number }[]} options.roads Each its line, `[[x, z], ...]`, and its width in metres.
 * @param {() => number} options.random
 * @param {{ x: number, z: number, yaw: number }[]} [options.doors=[]] Where one may go in, and the way one faces in doing so.
 * @param {(x: number, z: number) => boolean} [options.clearAt] Whether one may stand there.
 * @returns {object[]} People for `addCrowd` of a crowd system.
 * @throws {TypeError} In one line, where there are people and no road.
 */
export function planRoadWalkers({ count, roads, random, doors = [], clearAt = () => true }) {
  if (count > 0 && !roads.length)
    throw new TypeError('planRoadWalkers: people walk along roads, and there are none: give roads, or 0 people');
  const between = (from, to) => from + random() * (to - from),
    ways = roads.map(({ line, width = 5 }) => {
      const points = spacedCurve(line, STEP);
      return { points, half: Math.max(0.5, width / 2 - 0.7), length: points.length * STEP };
    }),
    all = ways.reduce((sum, { length }) => sum + length, 0),
    people = [];
  // A road by its length: a long one has more people.
  function anyWay() {
    let left = random() * all;
    return ways.find(({ length }) => (left -= length) <= 0) ?? ways[0];
  }
  // The place `off` metres to the side of a road's point `i`.
  function beside({ points }, i, off) {
    const before = points[Math.max(0, i - 1)],
      after = points[Math.min(points.length - 1, i + 1)],
      dx = after[0] - before[0],
      dz = after[1] - before[1],
      length = Math.hypot(dx, dz) || 1;
    return { x: points[i][0] - (dz / length) * off, z: points[i][1] + (dx / length) * off };
  }
  const standing = (x, z, yaw) => ({ ax: x, az: z, bx: x, bz: z, sp: 0, yaw, role: 'talk', ph: random() * 100, s: between(0.9, 1.06) });

  const knots = [];
  for (let pair = 0; pair < Math.round((count * TALKERS) / 2); pair++) {
    const way = anyWay(),
      { x, z } = beside(way, Math.floor(random() * way.points.length), way.half * (random() < 0.5 ? -1 : 1)),
      turn = random() * TAU,
      [dx, dz] = [(Math.sin(turn) * APART) / 2, (Math.cos(turn) * APART) / 2];
    if (knots.some(knot => Math.hypot(knot.x - x, knot.z - z) < KNOT_ROOM)) continue;
    knots.push({ x, z });
    if (clearAt(x + dx, z + dz) && clearAt(x - dx, z - dz))
      people.push(standing(x - dx, z - dz, turn), standing(x + dx, z + dz, turn + Math.PI));
  }
  for (let tries = 0; people.length < count && tries < count * 20; tries++) {
    const way = anyWay(),
      last = way.points.length - 1,
      from = Math.floor(random() * (last + 1)),
      steps = Math.max(2, Math.round(between(20, 90) / STEP)),
      to = Math.max(0, Math.min(last, from + (random() < 0.5 ? -steps : steps))),
      along = Math.sign(to - from),
      off = between(-way.half, way.half),
      points = [];
    if (Math.abs(to - from) < 2 && last >= 2) continue;
    for (let i = from; i !== to + along; i += along) {
      const place = beside(way, i, off + between(-0.3, 0.3));
      if (!clearAt(place.x, place.z)) break;
      points.push(random() < 0.12 ? { ...place, w: between(1, 4), yaw: random() * TAU } : place);
      if (!along) break;
    }
    if (points.length < 2) continue;
    const end = points[points.length - 1],
      door = doors.find(({ x, z }) => Math.hypot(x - end.x, z - end.z) < 14);
    if (door && random() < 0.5) points.push({ x: door.x, z: door.z, yaw: door.yaw, w: between(8, 25), hide: 1 });
    else end.w ??= between(2, 7);
    people.push({
      ...walkRound(points, between(1, 1.5), { rng: random, size: 0.9, spread: 0.16, retrace: true }),
      role: random() < LOADED ? 'carry' : 'walk',
    });
  }
  for (const person of people) person.home = (person.role === 'talk' ? 0.25 : 0) + random();
  const [[x, z]] = roads.length ? roads[0].line : [[0, 0]];
  gatherCompanions(people, seedAt(x, z, 6), { clearAt, shape: TOGETHER });
  return people;
}
