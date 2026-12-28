/**
 * Fine sand on a floor of stone, raked or blown into low ripples that run in rings round a pool, a stone or a tree, here and there swept away.
 *
 * ```js
 * import { rakedSand } from 'roamwright/geometry/props/raked-sand.js';
 *
 * rakedSand(into, { from: 5.2, rings: 14, within: 8.7 }); // round a pool, on a square of flagstones 17.4 m wide
 * rakedSand(into, { from: 0.8, rings: 9, gone: 0, sand: 0xd8d0c0 }); // round a stone in a garden of gravel
 * ```
 *
 * @level part
 * @need sand or gravel raked in rings round a pool or a stone, a garden of dry stones
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { creasedSheet } from '../shapes/creased-sheet.js';
import { withinOwn } from './craft.js';

const STEP = [0.25, 0.5, 1.2]; // metres between two places along a ripple, by detail

/** The ripples, about the joint, on the floor it stands on. No joints: one walks over them. */
export const rakedSand = definePart(
  'rakedSand',
  {
    from: [2, 0, 200, 'm'], // the radius of the innermost
    rings: [10, 1, 200],
    apart: [0.32, 0.02, 10, 'm'],
    broad: [0.13, 0.005, 5, 'm'],
    high: [0.022, 0.001, 1, 'm'],
    gone: [0.42, 0, 1], // how much of them has blown away, in drifts
    drift: [3, 0.1, 100], // how many pieces those leave of a ring, about
    within: [null, 0.1, 400, 'm'], // half the breadth of the square floor they lie on; none lies outside it
    sand: [0xeee8da],
    mottled: [0.03, 0, 0.5],
    stuff: ['stone'], // or 'rock', on which no wall's joints are drawn
  },
  (into, own) => {
    const { from, rings, apart, broad, high, gone, drift, sand, mottled, detail, seed } = own,
      chance = mulberry32(seed),
      { fbm } = createNoise(seed),
      edge = own.within ?? Infinity,
      lies = (ring, a, r) =>
        (!gone || fbm(Math.cos(a) * drift + ring * 0.2 + 40, Math.sin(a) * drift + 40, 2) >= gone) &&
        Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) * r <= edge;
    withinOwn(into, own, builder => {
      const ripple = (r, angles) => {
        const tone = C(sand, mottled, chance),
          rows = angles.map((a, i) => {
            const full = i && i < angles.length - 1 ? 0.75 + 0.5 * chance() : 0; // it runs out at both ends
            return [1, 0, -1].map(side => {
              const out = r + (side * broad * (0.3 + 0.7 * full)) / 2;
              return [Math.cos(a) * out, side ? 0 : high * full, Math.sin(a) * out];
            });
          });
        creasedSheet(builder, rows, rows.map(row => row.map(() => tone))); // prettier-ignore
      };
      for (let ring = 0; ring < rings; ring++) {
        const r = from + ring * apart,
          count = Math.max(6, Math.round((TAU * r) / STEP[detail]));
        let run = [];
        for (let k = 0; k <= count; k++) {
          const a = (k / count) * TAU;
          if (k < count && lies(ring, a, r)) run.push(a);
          else {
            if (run.length > 1) ripple(r, run);
            run = [];
          }
        }
      }
    });
    return {};
  },
);
