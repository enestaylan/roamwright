/**
 * A sprig broken off a bush: a twig that droops, with its needles or its leaves, to be stuck in a hat, laid on a grave or hung over a door.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { sprig } from 'roamwright/geometry/props/sprig-part.js';
 *
 * const green = new GeometryBuilder();
 * sprig(green); // juniper
 * sprig(green, { long: 0.18, leaf: 0.03, broad: 0.5, leaves: 9, green: 0x6d8a4a }); // an olive branch
 * ```
 *
 * It hangs from the joint, by its broken end, and droops towards +z.
 *
 * @level part
 * @need a sprig of juniper, a branch in a jug, green on a grave
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';

/** The sprig. Joint: `tip`. */
export const sprig = definePart(
  'sprig',
  {
    long: [0.08, 0.01, 2, 'm'],
    thick: [0.004, 0.0005, 0.05, 'm'], // its twig
    droops: [0.35, -2, 2, 'times'], // how far out it hangs, against its length
    leaves: [16, 1, 300],
    leaf: [0.018, 0.002, 0.4, 'm'], // how long one is
    broad: [0.22, 0.05, 1, 'times'], // against its length: a needle's or a leaf's
    green: [0x5c7f4c],
    wood: [0x5b4a2e],
    vary: [0.16, 0, 0.6],
  },
  (into, own) => {
    const { long, thick, droops, leaves, leaf, broad, green, wood, vary, detail, seed } = own,
      chance = mulberry32(seed),
      at = share => [0, -long * share, long * droops * share * share],
      count = detail ? Math.ceil(leaves / 2) : leaves;
    within(into, 'cloth', own, builder => {
      limb(builder, [0, 0.35, 0.7, 1].map(at), { thick, tip: 0.4, sides: 3, chance }, C(wood));
      for (let i = 0; i < count; i++) {
        const foot = at(0.12 + (0.88 * (i + 0.5)) / count),
          angle = i * 2.4 + chance(),
          out = leaf * (0.75 + 0.4 * chance()),
          tip = [foot[0] + Math.sin(angle) * out * 0.8, foot[1] - out * 0.55, foot[2] + Math.cos(angle) * out * 0.8],
          middle = foot.map((value, k) => value + (tip[k] - value) * 0.45),
          color = C(green, vary, chance),
          girth = { thick: out * broad, tip: 0, sides: detail ? 3 : 4, chance };
        limb(builder, [middle, foot], girth, color);
        limb(builder, [middle, tip], girth, color);
      }
    });
    return { tip: standAt(own, at(1)) };
  },
);
