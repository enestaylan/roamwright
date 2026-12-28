/**
 * A cloth that lies on the ground: a blanket, a banner pinned out, a map, a hawker's sheet. It has creases, edges as torn as it is worn, and what
 * is painted or sewn on it.
 *
 * ```js
 * import { laidCloth } from 'roamwright/geometry/props/laid-cloth.js';
 *
 * laidCloth(into, { wide: 1.4, deep: 0.9, cloth: 0x5a2430, worn: 0.7, pegs: true, figures: [{ shape: 'star', wide: 0.4, color: 0xd8ccb0 }] });
 * ```
 *
 * @level part
 * @need a cloth spread on the ground, a banner pinned to it
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { clothSheet, sewnOn, threads } from './cloth-sheet.js';
import { standAt, underOf, within } from './craft.js';
import { timber } from './timber.js';

const CELL = [0.09, 0.18, 0.4], // metres between two threads: near, middle, far
  OVER = 0.008; // metres it lies over the ground

/** The cloth, `deep` from its head at -z to its foot. Joints: `corners`, four; `top`, its middle, for what lies on it. */
export const laidCloth = definePart(
  'laidCloth',
  {
    wide: [1.6, 0.02, 100, 'm'],
    deep: [1.1, 0.02, 100, 'm'],
    creases: [0.02, 0, 1, 'm'], // how high they stand
    worn: [0.35, 0, 1], // how torn its edges are and how far its dye has gone
    pegs: [false], // a stake through each corner
    cloth: [0x7a2f28],
    border: [0, 0, 2, 'm'],
    trim: [0xb08d4a],
    figures: [null], // as a hanging's: `[{ shape: 'star', wide: 0.5, at: [0.5, 0.5], color }]`, or an `outline` in metres
    wood: [0x6a5a40],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
  },
  (into, own) => {
    const { wide, deep, creases, worn, pegs, border, detail, seed } = own,
      chance = mulberry32(seed),
      under = underOf(own, into),
      waves = Array.from({ length: 5 }, () => chance() * TAU),
      // how far each side is torn in at a share along it
      tears = Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => chance() ** 2.4)),
      torn = (side, share) => {
        const at = clamp(share, 0, 1) * 11,
          i = Math.min(10, Math.floor(at));
        return lerp(tears[side][i], tears[side][i + 1], at - i) * worn * 0.16;
      },
      place = (u, v) => {
        const x = lerp(torn(0, v), 1 - torn(1, v), u) - 0.5,
          z = lerp(torn(2, u), 1 - torn(3, u), v) - 0.5,
          [px, pz] = [x * wide, z * deep],
          // it lies flat at its edges and where it is pinned, and rucks up between
          loose = Math.min(1, 6 * Math.min(u, 1 - u) + 0.2) * Math.min(1, 6 * Math.min(v, 1 - v) + 0.2),
          ruck = Math.sin(u * 9 + v * 5 + waves[0]) * 0.5 + Math.sin(v * 13 - u * 6 + waves[1]) * 0.35 + Math.sin(u * 21 + waves[2]) * 0.15;
        return [px, under(px, pz) + OVER + creases * loose * Math.max(0, ruck), pz];
      },
      shares = (long, edge) => threads(clamp(Math.round(long / CELL[detail]), 2, 60), border ? [edge, 1 - edge] : []),
      [field, trim] = [C(own.cloth), C(own.trim)],
      [bu, bv] = [border / wide, border / deep];
    within(into, 'cloth', own, builder =>
      clothSheet(builder, {
        across: shares(wide, bu),
        down: shares(deep, bv),
        at: place,
        color: (u, v) => (border && (u < bu || u > 1 - bu || v < bv || v > 1 - bv) ? trim : field),
        tone: (u, v) => 0.95 + 0.12 * worn * Math.sin(u * 8 + waves[3]) * Math.sin(v * 7 + waves[4]),
        figures: sewnOn(own.figures?.map(figure => ({ at: [0.5, 0.5], ...figure })) ?? null, wide, deep),
      }),
    );
    const corners = [[0.05, 0.06], [0.95, 0.06], [0.05, 0.94], [0.95, 0.94]].map(([u, v]) => place(u, v)); // prettier-ignore
    if (pegs)
      within(into, 'wood', own, builder => {
        for (const [x, y, z] of corners)
          timber(builder, [x, y - 0.12, z], [x + (chance() - 0.5) * 0.05, y + 0.07 + 0.03 * chance(), z + (chance() - 0.5) * 0.05], { wide: 0.026, thick: 0.026 }, C(own.wood)); // prettier-ignore
      });
    return {
      corners: corners.map(corner => standAt(own, corner)),
      top: standAt(own, [0, OVER + creases * 0.5, 0], wide * 0.8, deep * 0.8),
    };
  },
);
