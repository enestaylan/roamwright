/**
 * A quiver: a case of leather bound at its mouth and its foot, its strap down one side, and the arrows in it with their feathers out.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { quiver } from 'roamwright/geometry/props/quiver-part.js';
 *
 * quiver(new GeometryBuilder(), { arrows: 12, feather: 0x8f3a2a });
 * ```
 *
 * It stands on its foot at the joint, its strap to the back.
 *
 * @level part
 * @need a quiver with arrows in it, leaning on a rock, on a peg or on a back
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { fletching } from './arrow-parts.js';
import { builderOf, standAt, within } from './craft.js';
import { limb } from './limb.js';
import { strapThrough } from './strap-part.js';
import { hollow, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

/** The quiver. Joint: `mouth`. */
export const quiver = definePart(
  'quiver',
  {
    long: [0.6, 0.2, 2, 'm'], // of the case
    wide: [0.12, 0.04, 0.5, 'm'], // its mouth; its foot is narrower
    flat: [0.72, 0.3, 1, 'times'], // how deep it is beside its breadth
    arrows: [9, 0, 60],
    shows: [0.17, 0.02, 0.8, 'm'], // how far their ends stand out of it
    leather: [0x4a3424],
    binding: [0x2e2118],
    shaft: [0xa88a5c],
    feather: [0xd8d0bc],
    strap: [true],
  },
  (into, own) => {
    const { long, wide, flat, arrows, shows, leather, binding, shaft, feather, strap, detail, seed } = own,
      chance = mulberry32(seed),
      half = wide / 2,
      outline = [[0, 0], [0.62, 0], [0.7, 0.012 / long], [0.76, 0.06], [0.75, 0.07], [0.86, 0.6], [0.94, 0.93], [1, 0.94], [1.02, 1]].map(([r, y]) => [r * half, y * long]), // prettier-ignore
      before = own.at?.clone() ?? new Matrix4();
    within(into, 'cloth', own, builder => {
      const sides = sidesFor(wide, detail),
        bands = [outline.slice(0, 5), outline.slice(4, 7), outline.slice(6)];
      bands.forEach((band, i) => turned(builder, i === 2 ? hollow(band, 0.004, { floor: band[0][1] }) : band, { sides, flat }, C(i === 1 ? leather : binding))); // prettier-ignore
      for (let i = 0; i < arrows; i++) {
        const out = Math.sqrt((i + 0.5) / arrows) * half * 0.72,
          round = i * TAU * 0.382,
          [x, z] = [Math.sin(round) * out, Math.cos(round) * out * flat],
          end = long + shows * (0.8 + 0.3 * chance()),
          lean = [1 + 0.25 * chance(), 1 + 0.25 * chance()];
        limb(builder, [[x * 0.8, long * 0.85, z * 0.8], [x * lean[0], end, z * lean[1]]], { thick: 0.009, tip: 1, sides: detail ? 3 : 5, chance }, C(shaft, 0.06, chance)); // prettier-ignore
        // a feather's joint is its very end, the shaft away along +z: here that is downwards
        fletching(builder, { at: before.clone().multiply(TRS(x * lean[0], end, z * lean[1], 1, 1, 1, chance() * TAU, Math.PI / 2)), long: 0.11, color: feather, detail: Math.max(1, detail), seed: 1 + i }); // prettier-ignore
      }
    });
    if (strap)
      strapThrough(builderOf(into, 'cloth'), {
        at: before,
        through: [[0, long * 0.96, -half * flat], [0, long * 0.8, -half * flat - 0.05], [0, long * 0.45, -half * flat - 0.075], [0, long * 0.14, -half * flat * 0.8]], // prettier-ignore
        out: [0, 0, -1],
        broad: 0.026,
        leather: binding,
        detail,
      });
    return { mouth: standAt(own, [0, long, 0], wide, wide * flat) };
  },
);
