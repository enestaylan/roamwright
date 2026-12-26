/**
 * Small things piled by hand, each tier a little smaller than the one it lies on: fruit on a stall, eggs, loaves, shellfish with their halves a little
 * open, shot beside a gun.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { tieredHeap } from 'roamwright/geometry/props/tiered-heap.js';
 *
 * tieredHeap(new GeometryBuilder(), { across: 5, along: 8, tiers: 3, tones: [0xa95132, 0xc28d42] });
 * tieredHeap(new GeometryBuilder(), { each: [0.115, 0.066, 0.21], split: true, tones: [0xb1a389, 0x4a4840] });
 * ```
 *
 * @level part
 * @need fruit, eggs, shot or shellfish piled up
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, createUnitShapes } from '../builder/primitives.js';
import { standAt, within } from './craft.js';

const shapes = [];

/** The heap, its foot on the joint and its length along z. Joint: `top`. */
export const tieredHeap = definePart(
  'tieredHeap',
  {
    across: [7, 1, 60], // how many lie side by side at its foot
    along: [11, 1, 120],
    tiers: [4, 1, 30],
    each: [[0.16, 0.15, 0.17]], // how wide, high and long one is, metres
    apart: [0.14, 0.005, 5, 'm'], // from the middle of one to that of the next
    loose: [0.25, 0, 1], // how far each strays from its place, a share of that
    split: [false], // each is two halves on a hinge, the lower of the first of the `tones`, the upper of the second
    tones: [[0x93843c, 0xa95132, 0xc28d42]],
    vary: [0.2, 0, 1],
  },
  (into, own) => {
    const { across, along, tiers, each, apart, loose, split, tones, vary, detail, seed } = own,
      [wide, high, long] = each,
      rise = high * (split ? 1.1 : 0.85),
      chance = mulberry32(seed),
      stray = () => (chance() - 0.5) * apart * loose,
      { sph, rock } = (shapes[0] ??= createUnitShapes()),
      shape = detail > 1 ? rock : sph,
      rows = Math.min(tiers, Math.ceil(Math.min(across, along) / 2));
    within(into, 'cloth', own, builder => {
      for (let tier = 0; tier < rows; tier++)
        for (let i = tier; i < across - tier; i++)
          for (let j = tier; j < along - tier; j++) {
            const [x, z] = [(i - (across - 1) / 2) * apart + stray(), (j - (along - 1) / 2) * apart + stray()],
              y = (tier + 0.5) * rise,
              turn = chance() * TAU;
            if (!split)
              builder.add(shape, C(tones[Math.floor(chance() * tones.length)], vary, chance), TRS(x, y, z, wide, high, long, turn));
            else
              for (const [half, side] of [-1, 1].entries())
                builder.add(
                  shape,
                  C(tones[half % tones.length], vary, chance),
                  TRS(x, y + side * high * 0.27, z, wide, high, long, turn, side * 0.14),
                );
          }
    });
    return { top: standAt(own, [0, rows * rise, 0]) };
  },
);
