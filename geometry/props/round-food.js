/**
 * What is round and eaten: a fruit, an onion, an egg, a roll of bread. A market's stalls are heaped with it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { roundFood } from 'roamwright/geometry/props/round-food.js';
 *
 * roundFood(new GeometryBuilder(), { wide: 0.09, high: 0.08, color: 0xc77f2a });
 * ```
 *
 * @level part
 * @need a fruit, an onion, an egg or a roll of my own, or a ball of clay
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { timber } from './timber.js';
import { turned } from './turned.js';

/** A round fruit, an onion, an egg or a roll of bread. Joint: `top`. */
export const roundFood = definePart(
  'roundFood',
  {
    wide: [0.075, 0.01, 0.6, 'm'],
    high: [0.068, 0.01, 0.6, 'm'],
    hollow: [0.1, 0, 0.5, 'times'], // how deep it goes in at its stalk
    stalk: [true],
    color: [0x9a3a24],
    stem: [0x4a3a22], // the stalk's color
    blush: [1.15, 0.5, 1.6, 'times'], // how bright its top is beside its foot
  },
  (into, own) => {
    const { wide, high, hollow: dint, stalk, color, stem, blush, detail } = own,
      half = wide / 2;
    within(into, 'cloth', own, builder => {
      const steps = detail ? 4 : 7;
      turned(
        builder,
        Array.from({ length: steps + 1 }, (_, i) => {
          const share = i / steps,
            angle = Math.PI * share;
          return [
            Math.sin(angle) * half,
            high * ((1 - Math.cos(angle)) / 2 - dint * Math.max(0, share - 0.72) * 3),
            0.7 + (blush - 0.7) * share,
          ];
        }),
        { sides: detail ? 6 : 11 },
        C(color),
      );
      if (stalk && !detail)
        timber(
          builder,
          [0, high * (0.97 - dint), 0],
          [0.004, high * 1.12, 0.002],
          { wide: 0.004, thick: 0.004, ease: 0.001, step: 1 },
          C(stem),
        );
    });
    return { top: standAt(own, [0, high, 0], wide, wide) };
  },
);
