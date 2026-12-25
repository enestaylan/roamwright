/**
 * A satchel of hide, open, with room in its mouth for what sticks out of it: letters, cards, scrolls, herbs. One that hangs shut at a belt is
 * `satchel` in `geometry/people/bag-parts.js`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { scroll } from 'roamwright/geometry/props/book-parts.js';
 * import { openSatchel } from 'roamwright/geometry/props/satchel-part.js';
 *
 * const into = new GeometryBuilder();
 * const { mouth } = openSatchel(into, { wide: 0.36 });
 * scroll(into, { at: mouth.at, long: 0.3 });
 * ```
 *
 * @level part
 * @need an open bag or satchel standing on the ground or held in two arms
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { clothSheet, threads } from './cloth-sheet.js';
import { standAt, within } from './craft.js';
import { curveThrough } from './forged-blade.js';
import { ringed } from './limb.js';
import { bentRod } from './turned.js';

/**
 * A satchel of hide that stands on its own bottom, its flap thrown back and its mouth open, the strap fallen beside it. Joint: `mouth`, for what
 * is stuck into it.
 */
export const openSatchel = definePart(
  'openSatchel',
  {
    wide: [0.4, 0.05, 3, 'm'],
    deep: [0.17, 0.02, 2, 'm'],
    high: [0.29, 0.03, 3, 'm'],
    full: [1, 0.3, 1.6], // how far its sides belly out
    strap: [0.034, 0, 0.3, 'm'], // how broad; 0 for none
    leather: [0x6b4a2e],
    lining: [0x2c1d12],
  },
  (into, own) => {
    const { wide, deep, high, full, strap, detail, seed } = own,
      chance = mulberry32(seed),
      hide = C(own.leather),
      around = detail ? 12 : 28,
      starts = chance() * TAU,
      ring = (share, by, tone, y = share * high) =>
        Array.from({ length: around }, (_, i) => {
          const a = (i / around) * TAU,
            square = v => Math.sign(v) * Math.abs(v) ** 0.55,
            slack = 1 + (detail ? 0 : 0.035) * Math.sin(3 * a + share * 5 + starts);
          return [(square(Math.sin(a)) * wide * by[0] * slack) / 2, y, (square(Math.cos(a)) * deep * by[1] * slack) / 2, tone];
        });
    within(into, 'cloth', own, builder => {
      const belly = 0.12 * full;
      ringed(
        builder,
        [
          ring(0, [0.02, 0.02], 0.6),
          ring(0, [0.94, 0.86], 0.62),
          ring(0.06, [1.01, 1.02], 0.8),
          ring(0.35, [1.02 + belly * 0.3, 1.05 + belly * 1.6], 1),
          ring(0.7, [0.99 + belly * 0.2, 0.98 + belly], 1.02),
          ring(0.94, [0.93, 0.78], 1.05),
          ring(1, [0.94, 0.8], 1.12),
        ],
        hide,
      );
      // down inside, into the dark
      ringed(builder, [ring(1, [0.94, 0.8], 1), ring(0.97, [0.9, 0.7], 0.8), ring(0.6, [0.86, 0.66], 0.35), ring(0.6, [0.02, 0.02], 0.3)], C(own.lining)); // prettier-ignore
      const flap = [0, 0.12, 0.3, 0.55, 0.8, 1],
        across = threads(detail ? 3 : 8);
      clothSheet(builder, {
        across,
        down: flap,
        at: (u, v) => {
          const x = (0.5 - u) * wide * (0.94 - 0.1 * v * v),
            over = v * high * 0.86,
            back = -deep * 0.41 - 0.045 * high * Math.sin(Math.min(1, v * 3.2) * Math.PI * 0.5) - 0.1 * over;
          return [
            x,
            high * (1 + 0.05 * Math.sin(Math.min(1, v * 4) * Math.PI)) - Math.max(0, over - 0.05 * high),
            back - 0.006 * Math.sin(u * 9 + starts) * v,
          ];
        },
        color: () => hide,
        lining: () => C(own.lining, 0).map(value => value * 1.7),
        tone: (_, v) => 0.86 + 0.1 * v,
      });
      if (strap && !detail)
        bentRod(
          builder,
          curveThrough(
            [
              [-wide * 0.47, high * 0.9, 0],
              [-wide * 0.6, high * 0.55, deep * 0.3],
              [-wide * 0.66, strap * 0.5, deep * 0.8],
              [-wide * 0.2, strap * 0.45, deep * 1.25],
              [wide * 0.35, strap * 0.45, deep * 1.1],
              [wide * 0.62, strap * 0.5, deep * 0.6],
              [wide * 0.57, high * 0.6, deep * 0.1],
              [wide * 0.47, high * 0.9, 0],
            ],
            4,
          ),
          { thick: strap * 0.16, wide: strap, across: [0.2, 0.35, 0.9], sides: 4 },
          hide.map(value => value * 0.82),
        );
    });
    return { mouth: standAt(own, [0, high * 0.62, 0], wide * 0.84, deep * 0.62, { high: high * 0.38 }) };
  },
);
