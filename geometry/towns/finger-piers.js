/**
 * The piers of a port that has grown into a city: one beside another out from a shore, some with a long shed, some bare, some laid out as gardens. Descriptions of houses for
 * `buildPlainHouse` and `createCityHorizon`. Worker-safe.
 *
 * ```js
 * import { fingerPiers } from 'roamwright/geometry/towns/finger-piers.js';
 *
 * const piers = fingerPiers({ shore: [[-1560, 0], [-1350, -390], [-760, -1500]], seed: 3, long: [150, 280] });
 * piers[0].footprint; // four corners, the first side along the shore
 * ```
 *
 * @level place
 * @need piers along a city's river
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';

const DECK = {
    like: 'works',
    walls: [['concrete', [0x8f8b82, 0x7f7b73]]],
    roofs: [
      ['panel', [0x9a978e, 0x87847b]],
      ['wood', [0x7a6a58]],
      ['grass', [0x5a6b3a]],
    ],
    setbacks: 0,
  },
  SHED = {
    like: 'works',
    walls: [['metal', [0x7d8a8c, 0x9aa09a, 0x6a5a50]]],
    roofs: [
      ['metal', [0x8b9190, 0x6f7674]],
      ['felt', [0x5a5852]],
    ],
    setbacks: 0,
  },
  EAVES = 9; // metres of a shed over the water

/**
 * @param {object} o
 * @param {number[][]} o.shore The shore, `[x, z]` metres, the water to the left of who walks along it.
 * @param {number} [o.seed=0] The same seed gives the same piers.
 * @param {number[]} [o.every=[62, 105]] How far apart they are, metres. @param {number[]} [o.long=[120, 260]] How far out they go. @param {number[]} [o.wide=[18, 40]] How broad they are.
 * @param {number} [o.sheds=0.55] How many carry a shed, 0 to 1. @param {number} [o.y=0] The height of the shore.
 * @returns {import('./city-building.js').HouseSpec[]} The decks, and the sheds on them.
 */
export function fingerPiers({ shore, seed = 0, every = [62, 105], long = [120, 260], wide = [18, 40], sheds = 0.55, y = 0 }) {
  const random = mulberry32(seed + 5),
    between = ([low, high]) => low + (high - low) * random(),
    piers = [];
  let left = between(every);
  for (let i = 1; i < shore.length; i++) {
    const [ax, az] = shore[i - 1],
      [bx, bz] = shore[i],
      whole = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / whole, (bz - az) / whole],
      // out over the water, to the left of the way along the shore
      [ox, oz] = [uz, -ux];
    for (; left < whole; left += between(every)) {
      const [half, far] = [between(wide) / 2, between(long)],
        box = (inset, from, to, height, foot, style) => {
          const at = (u, o) => [ax + ux * (left + u) + ox * o, az + uz * (left + u) + oz * o],
            footprint = [at(-half + inset, from), at(half - inset, from), at(half - inset, to), at(-half + inset, to)],
            [x, z] = at(0, (from + to) / 2);
          piers.push({
            ...{ footprint, x, z, y: y + foot, height, style },
            ...{ use: 'works', age: 60, seed: Math.floor(random() * 2 ** 31), sides: footprint.map(() => 'party') },
          });
        };
      box(0, -6, far, 2.2, -2, DECK);
      if (random() < sheds) box(2, 4, far - 5, EAVES * (0.7 + 0.6 * random()), 0.2, SHED);
    }
    left -= whole;
  }
  return piers;
}
