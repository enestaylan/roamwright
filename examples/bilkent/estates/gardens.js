/**
 * What grows at the feet of the houses: bushes of box, privet and firethorn, roses and oleander before the villas and the rows, a thinner border round the high blocks.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
import { ESTATE_HOUSES } from './houses.js';
import { PATHS } from './paths.js';
import { BROAD, STREETS, awayFromLine, isBuilt, onLots } from './streets.js';

const chance = createHash(131),
  SMALL = new Set(['row', 'pair', 'redVilla', 'greyVilla', 'yellowVilla', 'creamVilla']),
  NONE = new Set(['arcade', 'link', 'shops']),
  // `every` metres one bush, `share` of them there, `out` from the wall, `size` times the plant's own
  BORDERS = {
    small: { every: 1.5, share: 0.8, out: [1, 3.6], size: [0.55, 1.15], blooms: 0.3 },
    high: { every: 2, share: 0.65, out: [1.3, 4.6], size: [0.6, 1.25], blooms: 0.1 },
  },
  // linear: leaves, and the heads of roses, oleander and hydrangea
  LEAVES = [
    [0.075, 0.125, 0.035],
    [0.1, 0.15, 0.045],
    [0.06, 0.1, 0.042],
    [0.13, 0.155, 0.05],
    [0.085, 0.11, 0.06],
  ],
  HEADS = [
    [0.55, 0.03, 0.04],
    [0.7, 0.66, 0.58],
    [0.68, 0.22, 0.28],
    [0.62, 0.1, 0.16],
    [0.72, 0.5, 0.12],
  ];

const isFree = (x, z) =>
  !isBuilt(x, z) &&
  !onLots(x, z, 0.8) &&
  STREETS.every(({ line, width }) => awayFromLine(line, x, z) > width / 2 + BROAD + 1.3) &&
  PATHS.every(({ line, width }) => awayFromLine(line, x, z) > width / 2 + 0.7);

/** @returns {{ bushes: number[][], blooms: number[][] }} Each `[x, z, size, turn, r, g, b]`, its colour linear. */
export function estateGardens() {
  const bushes = [],
    blooms = [];
  ESTATE_HOUSES.forEach(({ outline, kind }, number) => {
    if (NONE.has(kind)) return;
    const { every, share, out, size, blooms: inBloom } = BORDERS[SMALL.has(kind) ? 'small' : 'high'],
      turned = outline.reduce((sum, [ax, az], i) => sum + ax * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * az, 0) > 0 ? 1 : -1; // prettier-ignore
    outline.forEach(([ax, az], side) => {
      const [bx, bz] = outline[(side + 1) % outline.length],
        long = Math.hypot(bx - ax, bz - az),
        [ux, uz] = [(bx - ax) / long, (bz - az) / long];
      for (let step = 0; step < Math.floor(long / every); step++) {
        const own = n => chance(number * 40 + side, step, n);
        // together in groups, with bare stretches between
        if (own(1) > share || chance(number * 40 + side, Math.floor(step / 4), 9) < 0.25) continue;
        const along = (step + 0.2 + 0.6 * own(2)) * every,
          away = (out[0] + (out[1] - out[0]) * own(3) ** 1.6) * turned,
          [x, z] = [ax + ux * along + uz * away, az + uz * along - ux * away];
        if (!isFree(x, z)) continue;
        const isBloom = chance(number, Math.floor(step / 3), side + 60) < inBloom,
          colours = isBloom ? HEADS : LEAVES,
          colour = colours[Math.floor(chance(number, Math.floor(step / 3), isBloom ? 5 : own(4)) * colours.length)];
        (isBloom ? blooms : bushes).push([x, z, size[0] + (size[1] - size[0]) * own(5), own(6) * 6.28, ...colour]);
      }
    });
  });
  return { bushes, blooms };
}
