/**
 * A blanket drawn up over somebody who lies down, or over what was put there to look like somebody: it stands where they are, sinks between them and
 * the ground, and lies in folds round them.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { blanketOver } from 'roamwright/geometry/props/blanket-over.js';
 *
 * const bed = new GeometryBuilder();
 * blanketOver(bed); // over one who sleeps, their feet to +z
 * blanketOver(bed, { long: 1.5, over: [[0, -0.3, 0.5, 0.7, 0.2], [0.1, 0.35, 0.4, 0.5, 0.16]] }); // over two packs
 * ```
 *
 * Its middle is at the joint, on the ground, its length along z.
 *
 * @level part
 * @need a blanket over a sleeper, a wounded man or a bed that is not slept in
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { clothSheet } from './cloth-sheet.js';
import { standAt, within } from './craft.js';

const CELL = [0.032, 0.07, 0.16]; // metres between the threads that are drawn, near, across a room and far

/** The blanket. Joint: `top`, its middle. */
export const blanketOver = definePart(
  'blanketOver',
  {
    wide: [1.1, 0.2, 6, 'm'],
    long: [1.36, 0.2, 8, 'm'],
    // what lies under it: `[x, z, wide, long, high]` metres each, the middle of it, its size and how high it stands
    over: [
      [
        [0, -0.18, 0.62, 1.2, 0.3],
        [0, 0.36, 0.5, 0.9, 0.22],
      ],
    ],
    folds: [0.016, 0, 0.2, 'm'], // how deep
    cloth: [0x5f5648],
    band: [null], // the colour of a band woven in across it, near its upper edge
    vary: [0.05, 0, 0.4],
  },
  (into, own) => {
    const { wide, long, over, folds, band, vary, detail, seed } = own,
      chance = mulberry32(seed),
      waves = Array.from({ length: 5 }, () => chance() * TAU),
      [cloth, woven] = [C(own.cloth), band === null ? null : C(band)],
      // how high what is under it holds it up there: the highest of them, each as round as a body
      held = (x, z) =>
        over.reduce((most, [mx, mz, w, l, h]) => {
          const [across, along] = [Math.abs(x - mx) / (w / 2), Math.abs(z - mz) / (l / 2)],
            // cloth does not follow the round down to the ground, it leaves it and comes down in a slope
            side = across < 0.75 ? Math.sqrt(1 - (across * 0.86) ** 2) : 0.764 * sstep(1.75, 0.6, across);
          return Math.max(most, h * side * sstep(1.25, 0.72, along));
        }, 0),
      place = (u, v) => {
        const x = (u - 0.5) * wide,
          z = (v - 0.5) * long,
          edge = sstep(0, 0.12, Math.min(u, 1 - u)) * sstep(0, 0.06, Math.min(v, 1 - v)),
          up = held(x, z),
          fold = Math.sin(x * 17 + z * 9 + waves[0]) + 0.75 * Math.sin(z * 23 - x * 6 + waves[1]) + 0.5 * Math.sin(x * 31 + waves[2]),
          // it draws in where it has to climb
          pull = 1 - 0.1 * Math.min(1, up / 0.3);
        return [
          x * pull + 0.012 * Math.sin(z * 11 + waves[3]),
          0.008 + up + folds * (0.45 + 0.55 * edge) * Math.max(0.05, 0.55 + 0.3 * fold),
          z + 0.014 * Math.sin(x * 9 + waves[4]),
        ];
      },
      shares = size =>
        Array.from({ length: Math.round(size / CELL[detail]) + 1 }, (_, i, all = Math.round(size / CELL[detail])) => i / all);
    within(into, 'cloth', own, builder =>
      clothSheet(builder, {
        across: shares(wide),
        down: shares(long),
        at: place,
        color: (u, v) => (woven && Math.abs(v - 0.16) < 0.052 ? woven : cloth),
        tone: (u, v) => 1 + vary * (Math.sin(u * 7 + waves[1]) * Math.sin(v * 6 + waves[2]) + 0.6 * Math.sin(u * 40) * Math.sin(v * 46)),
      }),
    );
    return { top: standAt(own, place(0.5, 0.5), wide * 0.6, long * 0.6) };
  },
);
