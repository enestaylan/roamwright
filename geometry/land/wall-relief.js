/**
 * The rock of a great wall that a land's own sheet can show: a step of a tableland (`geometry/land/mountain-climate.js`) hundreds of
 * metres high and wide enough to stand on many of the sheet's points. Buttresses stand out between bays, gullies run from its rim
 * to its foot, ledges wander across it, and its rim is worn round. All of it is read along the rim, so that a buttress stands from
 * the foot to the top and the wall never folds over itself. A narrower wall stands on two or three points: it is given a mesh of
 * its own (`geometry/land/cliff-faces.js`). Plain arithmetic over seeded noise, the same on a page and in a worker.
 *
 * ```js
 * const wall = createWallRelief({ vnoise: createNoise(3).vnoise });
 * ```
 *
 * @level part
 * @need a great cliff with buttresses, gullies and ledges in a land's ground
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** How broken a great wall is: its buttresses, gullies, crags and ledges and the round of its rim, each by its size. */
export const WALL_RELIEF = Object.freeze({
  /** Metres of half its width from which a wall is wide enough. */
  least: 12,
  /** Buttresses and bays, the gullies between them and the crags on them: metres from one to the next along the rim, and how far
   *  each moves the wall, in its half widths. */
  bays: [210, 0.9],
  gullies: [96, 0.5],
  crags: [34, 0.16],
  /** Its ledges: how high up it each runs, 0 to 1 of its width, how far it wanders up and down, and metres wide. */
  ledges: [
    [0.36, 0.2, 17],
    [0.68, 0.22, 15],
  ],
  /** How much further in than its half width the rim is worn round, at the least and at the most, in half widths. */
  round: [0.1, 0.75],
});

const BAYS = 361, // channels of the noise
  GULLIES = 363,
  CRAGS = 365,
  LEVELS = 367,
  SHOWS = 369,
  WORN = 371;

/**
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {Partial<typeof WALL_RELIEF>} [options.shape] - Changes to {@link WALL_RELIEF}.
 * @returns {(relief: number, within: number, apron: number, lip: number, x: number, z: number) => number}
 *   The height of a step `relief` metres high at a place `within` metres inside its edge (negative outside), its foot `apron`
 *   metres out and its wall `lip` metres to either side of the edge; (x, z) is the place of the edge nearest to it. Nought past
 *   its foot, the whole height on its top.
 */
export function createWallRelief({ vnoise, shape = {} }) {
  const { bays, gullies, crags, ledges, round } = { ...WALL_RELIEF, ...shape },
    crest = (x, z, [over], channel) => 1 - Math.abs(2 * vnoise(x / over, z / over, channel) - 1); // sharp along a line, broad between
  return (relief, within, apron, lip, x, z) => {
    const onWall = sstep(-apron, -0.4 * lip, within) * sstep(1.9 * lip, 0.7 * lip, within),
      stands =
        bays[1] * (vnoise(x / bays[0], z / bays[0], BAYS) - 0.5) -
        gullies[1] * (crest(x, z, gullies, GULLIES) ** 3 - 0.25) -
        crags[1] * (crest(x, z, crags, CRAGS) - 0.5),
      at = within + onWall * lip * stands,
      top = lip * (1 + lerp(round[0], round[1], vnoise(x / 130, z / 130, WORN))),
      wide = top + lip,
      across = clamp((at + lip) / wide, 0, 1),
      ends = sstep(0, 0.15, across) * sstep(1, 0.85, across);
    let up = across;
    for (let i = 0; i < ledges.length; i++) {
      const [level, wanders, metres] = ledges[i],
        off = across - level - 2 * wanders * (vnoise(x / 170, z / 170, LEVELS + 10 * i) - 0.5),
        shows = sstep(0.25, 0.6, vnoise(x / 120, z / 120, SHOWS + 10 * i));
      up -= 0.95 * ends * shows * off * Math.exp(-((off / (metres / wide)) ** 2));
    }
    return relief * (0.18 * sstep(-apron, 0, at) + 0.82 * sstep(0, 1, up));
  };
}
