/**
 * Flags on poles that lean out from the fronts of a street's houses, as hotels, theatres and great shops have them: where each hangs. `createFrontFlags`
 * (rendering/towns/front-flags.js) draws them, moving in the wind. Worker-safe.
 *
 * ```js
 * import { frontFlags } from 'roamwright/geometry/towns/front-flags.js';
 * import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
 *
 * const { houses } = planQuarter({ seed: 7 });
 * const rows = frontFlags(houses, { every: 30, kinds: ['striped', 'halves'] }); // a shopping street
 * const parade = frontFlags(houses, { every: 9, kinds: ['disc'], seed: 4 }); // a festival
 * const port = frontFlags(houses, { every: 60, colours: [[0x113855, 0xffffff, 0xb27540]] }); // the quays
 * ```
 *
 * @level part
 * @need flags on the fronts of a street
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { pointSegmentDistance } from '../../math/light/sight-rays.js';
import { shopsOf } from './city-shops.js';

const POLES = [1, 2, 3], // of them side by side
  BETWEEN = 1.9, // metres from one to the next
  UP = [6.2, 9.5], // metres over the pavement their feet are
  LEAN = 0.62; // radians a pole rises over the level

/**
 * One flag.
 * @typedef {object} FrontFlag
 * @property {number} x Where the foot of its pole is, metres. @property {number} y Metres up. @property {number} z See `x`.
 * @property {number} ax The way out of the wall, on the ground plan, of length one. @property {number} az See `ax`.
 * @property {number} [lean=0.62] Radians its pole rises over the level; a quarter turn for one that stands upright.
 * @property {number} [long=2.6] Metres of the pole. @property {number[]} [size=[1.3, 2.1]] Metres of cloth along the pole and away from it.
 * @property {keyof typeof import('../../rendering/towns/front-flags.js').FLAG_KINDS} [kind='halves'] What is on it. @property {number[]} [colours] Its three, sRGB hex.
 */

/**
 * Hangs flags along the fronts that have shops, in groups of one to three.
 *
 * @param {Parameters<typeof shopsOf>[0][]} houses Houses with their looks.
 * @param {object} [o]
 * @param {number} [o.every=30] About so many metres of front to a group. @param {string[]} [o.kinds=['halves']] What is on them, by turns. @param {number[][]} [o.colours] Threes of colours, sRGB hex, by turns.
 * @param {{ line: number[][], up: number[] }[]} [o.beside=[]] What else hangs on the fronts, along which `line` and between which heights. @param {number} [o.apart=2.5] Metres kept from it. @param {number} [o.seed=1]
 * @returns {FrontFlag[]}
 */
export function frontFlags(
  houses,
  { every = 30, kinds = ['halves'], colours = [[0x8c1c22, 0xe8e2d2, 0x1d2f55]], beside = [], apart = 2.5, seed = 1 } = {},
) {
  const random = mulberry32(seed),
    at = ([x, z]) => [x, 0, z],
    isTaken = (x, z, y) =>
      beside.some(
        ({ line, up: [low, high] }) =>
          low < y + 3 && high > y - 3 && line.some((to, i) => i && pointSegmentDistance([x, 0, z], at(line[i - 1]), at(to)) < apart),
      );
  let next = 0;
  return houses.flatMap(house =>
    shopsOf(house).flatMap(({ frame, length }) =>
      Array.from({ length: Math.floor(length / every + random()) }, () => {
        const count = POLES[Math.floor(random() * POLES.length)],
          along = length * (0.15 + 0.7 * random()),
          y = UP[0] + (UP[1] - UP[0]) * random(),
          spots = Array.from({ length: count }, (_, i) => along + (i - (count - 1) / 2) * BETWEEN);
        if (y > (house.height ?? 12) - 1.5 || spots[0] < 0.6 || spots.at(-1) > length - 0.6) return [];
        const rows = spots.map(u => ({
          ...{ x: frame.x + frame.ax * u, y, z: frame.z + frame.az * u, ax: frame.nx, az: frame.nz, lean: LEAN },
          ...{ kind: kinds[next % kinds.length], colours: colours[next++ % colours.length] },
        }));
        return rows.some(({ x, z }) => isTaken(x, z, y)) ? [] : rows;
      }).flat(),
    ),
  );
}
