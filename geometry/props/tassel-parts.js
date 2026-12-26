/**
 * Hair and yarn that hang in a bunch: a horse's tail on a standard, a tassel on a curtain or a harness, a plume, a fly whisk.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { tassel } from 'roamwright/geometry/props/tassel-parts.js';
 *
 * tassel(new GeometryBuilder(), { long: 0.7, thick: 0.07, hair: 0x2b211b }); // a horse's tail, tied at its root
 * ```
 *
 * @level part
 * @need a horse's tail, a tassel or a plume of hair that hangs from something
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';
import { bentRod } from './turned.js';

/** A bunch of hair that hangs down from its joint, where it is tied, and spreads towards its ends. Joint: `end`. */
export const tassel = definePart(
  'tassel',
  {
    long: [0.6, 0.01, 8, 'm'],
    thick: [0.07, 0.003, 2, 'm'], // the bunch, where it is fullest
    locks: [14, 3, 80],
    uneven: [0.3, 0, 0.9], // how much shorter the shortest is
    out: [0, -4, 4, 'm'], // how far towards +z its ends hang, blown or held away
    hair: [0x2b211b],
    cord: [0x8a7650], // it is tied with; false for none
  },
  (into, own) => {
    const { long, thick, locks, uneven, out, cord, detail, seed } = own,
      chance = mulberry32(seed),
      hair = C(own.hair),
      many = detail ? Math.ceil(locks / 2.5) : locks,
      lock = (thick / Math.sqrt(many)) * 1.15,
      reach = long * 0.07;
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < many; i++) {
        const turn = (i / many) * TAU * 3.236, // each stands in the widest gap the others leave
          off = Math.sqrt((i + 0.5) / many) * 0.5 * (thick - lock),
          end = long * (1 - uneven * chance()),
          tone = 0.72 + 0.5 * chance(),
          sway = (chance() - 0.5) * 0.3,
          at = (share, wide) => {
            const angle = turn + sway * share;
            return [Math.cos(angle) * off * wide, -end * share, Math.sin(angle) * off * wide + out * share * share];
          };
        limb(
          builder,
          [at(0, 0.35), [...at(reach / end, 0.45)], at(0.35, 1.1), at(0.7, 1), at(1, 0.55)],
          { thick: lock, tip: 0.12, sides: detail ? 3 : 4, chance },
          hair.map(value => value * tone),
        );
      }
      if (cord !== false)
        bentRod(
          builder,
          Array.from({ length: 9 }, (_, i) => [
            Math.cos((i / 9) * TAU) * thick * 0.27,
            -reach * 0.6,
            Math.sin((i / 9) * TAU) * thick * 0.27,
          ]),
          { thick: thick * 0.13, sides: 4, wide: reach * 0.7, across: [0, 1, 0], closed: true, twist: 0.3 },
          C(cord),
        );
    });
    return { end: standAt(own, [0, -long, out]) };
  },
);
