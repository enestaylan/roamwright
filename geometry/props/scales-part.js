/**
 * A pair of scales: a turned foot and pillar, a beam that tips on its pivot, and a pan on three chains under each end.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { pairOfScales } from 'roamwright/geometry/props/scales-part.js';
 *
 * const { pans } = pairOfScales(new GeometryBuilder(), { high: 0.5, tips: 0.12, metal: 0xb49658 }); // `pans[0]` is the lower one
 * ```
 *
 * @level part
 * @need scales on a merchant's, an apothecary's or a tax collector's table
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';
import { hollow, turned } from './turned.js';

/** The scales, their foot on the joint, the beam along x. Joints: `pans`, the floor of each, the one to −x first, as wide as it is. */
export const pairOfScales = definePart(
  'pairOfScales',
  {
    high: [0.5, 0.05, 6, 'm'], // to the pivot of the beam
    wide: [0.52, 0.04, 6, 'm'], // the beam
    pan: [0.18, 0.02, 3, 'm'], // across one
    hangs: [null, 0.02, 5, 'm'], // how far under the beam the pans are; half the height, if not said
    tips: [0, -0.6, 0.6], // radians the beam leans, down at −x
    metal: [0xb49658],
  },
  (into, own) => {
    const { high, wide, pan, tips, detail } = own,
      hangs = own.hangs ?? high * 0.5,
      color = C(own.metal),
      chance = mulberry32(own.seed),
      thick = high * 0.036,
      sides = [16, 10, 6][detail],
      ends = [-1, 1].map(side => [(side * Math.cos(tips) * wide) / 2, high + side * Math.sin(tips) * (wide / 2), 0]);
    within(into, 'iron', own, builder => {
      const foot = high * 0.17,
        bar = (points, across, tip = 1) => limb(builder, points, { thick: across, tip, sides: [6, 5, 3][detail], chance }, color);
      turned(builder, [[0, 0], [foot, 0], [foot, high * 0.025], [foot * 0.72, high * 0.05], [thick, high * 0.12], [thick * 0.62, high * 0.5], [thick * 0.62, high * 0.94], [thick * 1.3, high * 0.97], [0, high * 1.06]], { sides }, color); // prettier-ignore
      bar([ends[0], [0, high + thick * 0.8, 0], ends[1]], thick * 0.9); // bowed up a little to its pivot
      bar(
        [
          [0, high, 0],
          [Math.sin(tips) * high * 0.2, high - high * 0.2, thick],
        ],
        thick * 0.4,
        0.3,
      ); // the tongue that shows the balance
      for (const [x, y] of ends)
        for (let i = 0; i < 3; i++) {
          const a = (i * TAU) / 3;
          bar([[x, y, 0], [x + (Math.cos(a) * pan) / 2, y - hangs + pan * 0.1, (Math.sin(a) * pan) / 2]], thick * 0.22); // prettier-ignore
        }
    });
    for (const [x, y] of ends)
      within(into, 'iron', { ...own, at: standAt(own, [x, y - hangs, 0]).at }, builder => turned(builder, hollow([[0, 0], [pan * 0.3, 0.004], [pan * 0.5, pan * 0.1]], pan * 0.02, detail), { sides }, color)); // prettier-ignore
    return { pans: ends.map(([x, y]) => standAt(own, [x, y - hangs + pan * 0.02, 0], pan * 0.8, pan * 0.8)) };
  },
);
