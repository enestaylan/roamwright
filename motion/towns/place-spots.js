/**
 * Where people come to rest about a place, as groups of spots for `createPlacePeople`: a ring on a lawn or on a square, a row along a step, a wall or a kerb, the
 * places round a bench that is told, people strewn over a lawn.
 *
 * ```js
 * const stays = [
 *   ringOf({ x: 4, z: 8, count: 4, wide: 0.9, rest: 'cross' }), // four on the grass
 *   ringOf({ x: -6, z: 2, count: 3, wide: 0.6, rest: 'talk' }), // three who stand and talk
 *   ...rowAlong({ line: [[0, 0], [9, 0]], y: 0.48, perch: 0.48, rest: 'ground' }), // on a low wall, their feet on the ground
 *   ...strewn({ area: [[10, 10], [30, 10], [30, 30], [10, 30]], count: 8, seed: 3 }),
 * ];
 * ```
 *
 * @level part
 * @need places for people to sit in a ring, on a step, on a wall, about a lawn
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';

const HIPS_AHEAD = 0.27, // metres before their spot whoever sits on the ground has the hips (people/pastimes.js): a ring is as wide as they sit, not as they are put
  TRIES = 30;

/**
 * @typedef {object} Stay Where people come to rest, one or a few together.
 * @property {{ x: number, z: number, y?: number, yaw: number, perch?: number, table?: number, aside?: number }[]} spots Each one's place and the way they face, radians, 0 to +z;
 *   `y` the height they rest on, metres (the ground's if left out), `perch` how much lower their feet stand; `table` how high the table before them is, and
 *   `aside` on which side of the chair they come to it, metres to their left.
 * @property {string} [rest='sit'] `sit`, `ground`, `cross`, `lie`, `prone`, `lean`, or upright: `talk`, `wait`, `phone`.
 * @property {Record<string, number>} [at] What they do there, each with how often (`PASTIMES`, people/pastimes.js).
 * @property {number[]} [minutes] How long they stay, from and to.
 * @property {number | [number, number][]} [hours=1] How often it is chosen by the hour, 0 to 1 (`shareAt`, place-hours.js).
 * @property {number[][]} [by] `[x, z]` they go by from the ways to it.
 * @property {boolean} [roofed=false] Whether it is dry there in the rain.
 */

/**
 * People in a ring who face one another.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number} o.x Its middle. @param {number} o.z
 * @param {number} o.count How many places.
 * @param {number} [o.wide=0.8] Metres from the middle to each.
 * @param {number} [o.turn=0] Radians it is turned.
 * @param {number} [o.y] The height they rest on, metres; the ground's if left out.
 * @returns {Stay}
 */
export function ringOf({ x, z, count, wide = 0.8, turn = 0, y, ...stay }) {
  const back = ['cross', 'ground', 'lie', 'prone'].includes(stay.rest) ? HIPS_AHEAD : 0,
    spots = Array.from({ length: count }, (_, i) => {
      const yaw = turn + (i / count) * TAU;
      return { x: x - Math.sin(yaw) * (wide + back), z: z - Math.cos(yaw) * (wide + back), yaw, ...(y !== undefined && { y }) };
    });
  return { spots, ...stay };
}

/**
 * People in a row along an edge, their backs to its left as it is drawn, in ones, twos and threes.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number[][]} o.line `[x, z]` points of the edge.
 * @param {number} o.y Its height, metres. @param {number} [o.perch=0] How much lower the feet stand.
 * @param {number} [o.apart=0.62] Metres from one to the next of those who sit together, and `between` two groups.
 * @param {number} [o.between=1.5]
 * @param {number} [o.back=0] Metres their spot is behind the edge.
 * @param {number} [o.seed=0]
 * @returns {Stay[]} One for each group.
 */
export function rowAlong({ line, y, perch = 0, apart = 0.62, between = 1.5, back = 0, seed = 0, ...stay }) {
  const random = mulberry32(seed + 4127),
    stays = [];
  for (let i = 1; i < line.length; i++) {
    const [[x0, z0], [x1, z1]] = [line[i - 1], line[i]],
      long = Math.hypot(x1 - x0, z1 - z0),
      [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long],
      yaw = Math.atan2(-uz, ux); // (to the right of the way it is drawn)
    let at = apart / 2 + random() * between * 0.5;
    while (at < long - apart / 2) {
      const spots = [],
        many = 1 + Math.floor(random() * 3);
      for (let n = 0; n < many && at < long - apart / 2; n++, at += apart)
        spots.push({ x: x0 + ux * at - Math.sin(yaw) * back, z: z0 + uz * at - Math.cos(yaw) * back, y, perch, yaw: yaw + (many > 1 ? (n - (many - 1) / 2) * -0.18 : 0) });
      stays.push({ spots, ...stay });
      at += between * lerp(0.6, 1.4, random());
    }
  } // prettier-ignore
  return stays;
}

/** How people are about a lawn, unless told: how they rest, in how many, and what they do. */
export const ON_LAWNS = Object.freeze([
  { rest: 'cross', count: [3, 5], wide: 0.75, weight: 3, at: { chat: 5, eat: 1, phone: 1 } },
  { rest: 'cross', count: [1, 2], wide: 0.7, weight: 2, at: { read: 2, type: 2, write: 1, chat: 2, phone: 1 } },
  { rest: 'lie', count: [1, 2], wide: 0.35, weight: 2, at: { read: 2, rest: 3 }, side: true },
  { rest: 'prone', count: [1, 2], wide: 0.35, weight: 1.6, at: { read: 3, type: 2, write: 1, chat: 1 }, side: true },
  { rest: 'ground', count: [1, 3], wide: 0.35, weight: 1.6, at: { chat: 3, read: 1, phone: 1 }, side: true },
]);

/**
 * Groups strewn over an area, clear of one another.
 *
 * @param {object} o What a `Stay` has, and besides
 * @param {number[][]} o.area `[x, z]` corners. @param {number} o.count How many groups.
 * @param {number} [o.apart=3.2] Metres between the middles of two.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether one can rest there.
 * @param {typeof ON_LAWNS} [o.ways=ON_LAWNS] `side`: they are side by side and look the same way, not in a ring.
 * @param {number} [o.facing] The way those side by side look, more or less, radians: at a view, or away from the sun.
 * @param {number} [o.seed=0]
 * @returns {Stay[]}
 */
export function strewn({ area, count, apart = 3.2, isFree = () => true, ways = ON_LAWNS, facing, seed = 0, ...stay }) {
  const random = mulberry32(seed + 9241),
    [xs, zs] = [area.map(([x]) => x), area.map(([, z]) => z)],
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
    whole = ways.reduce((sum, { weight }) => sum + weight, 0),
    middles = [],
    stays = [];
  const isInside = (x, z) =>
    area.reduce((inside, [ax, az], i) => {
      const [bx, bz] = area[(i + 1) % area.length];
      return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !inside : inside;
    }, false);
  for (let tries = 0; stays.length < count && tries < count * TRIES; tries++) {
    const [x, z] = [lerp(x0, x1, random()), lerp(z0, z1, random())];
    if (!isInside(x, z) || !isFree(x, z) || middles.some(([mx, mz]) => Math.hypot(mx - x, mz - z) < apart)) continue;
    let left = random() * whole;
    const way = ways.find(({ weight }) => (left -= weight) <= 0) ?? ways[0],
      { rest, wide, at, side } = way,
      [few, most] = way.count,
      many = few + Math.floor(random() * (most - few + 1)),
      turn = facing === undefined ? random() * TAU : facing + (random() - 0.5) * 1.6;
    middles.push([x, z]);
    stays.push(
      side
        ? {
            spots: Array.from({ length: many }, (_, i) => {
              const off = (i - (many - 1) / 2) * 2 * (wide + 0.03);
              return { x: x + Math.cos(turn) * off, z: z - Math.sin(turn) * off, yaw: turn + (random() - 0.5) * 0.3 };
            }),
            ...{ rest, at, ...stay },
          }
        : ringOf({ x, z, count: many, wide, turn, rest, at, ...stay }),
    );
  }
  return stays;
}
