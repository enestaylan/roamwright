/**
 * A wall of lockers that parcels are left in, as stands before a dormitory or a shop: rows of doors of a few heights, a post with a screen among them, and a thin roof over whoever opens one.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { parcelLockers } from 'roamwright/geometry/props/parcel-lockers.js';
 *
 * parcelLockers(new GeometryBuilder(), { wide: 5, color: 0xf0c020, band: 0x24336b });
 * parcelLockers(new GeometryBuilder(), { wide: 2.6, roof: 0, screen: 0.2 }); // indoors
 * ```
 *
 * @level part
 * @need a parcel locker, a wall of lockers with a screen, for a pavement or a hall
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';

const HEIGHTS = [0.2, 0.2, 0.36, 0.36, 0.62], // of a door, metres
  POST = 0.62, // how wide the post with the screen is
  GAP = 0.012;

/** The lockers, their back at z = 0, their joint on the ground under the middle of it; one opens them from +z. Joint: `screen`, the middle of its face. */
export const parcelLockers = definePart(
  'parcelLockers',
  {
    wide: [4.4, 1.4, 20, 'm'],
    high: [2.1, 1, 4, 'm'],
    deep: [0.62, 0.2, 2, 'm'],
    column: [0.52, 0.2, 2, 'm'], // how wide a door is, about
    screen: [0.45, 0, 1], // where along it the post stands
    roof: [0.7, 0, 3, 'm'], // how far its roof stands out before it; none with 0
    color: [0xf2c21f],
    band: [0x25356f], // along the top, and of the post's foot
    frame: [0x3c4246],
    bezel: [0x0e1722],
    display: [0x8fb7d8],
    canopy: [0x8d9396],
  },
  (into, own) => {
    const { wide, high, deep, column, screen, roof, color, band, frame, seed, detail } = own,
      hash = createHash((seed ?? 3) % 9973),
      foot = 0.1,
      top = high - 0.24,
      post = -wide / 2 + POST / 2 + screen * (wide - POST);
    within(into, 'iron', own, builder => {
      const box = (colour, [x0, x1], [y0, y1], [z0, z1]) =>
          metalBench(builder, own, colour).plate([(x0 + x1) / 2, y0, (z0 + z1) / 2], [(x0 + x1) / 2, y1, (z0 + z1) / 2], x1 - x0, z1 - z0, { across: [1, 0, 0] }), // prettier-ignore
        edge = wide / 2;
      box(frame, [-edge, edge], [0, foot], [0.04, deep - 0.05]);
      box(dim(C(color), 0.72), [-edge, edge], [foot, high], [0, deep - 0.02]);
      box(band, [-edge, edge], [top + GAP, high], [deep - 0.02, deep]);
      for (const [from, to] of [
        [-edge, post - POST / 2],
        [post + POST / 2, edge],
      ]) {
        // prettier-ignore
        const many = Math.round((to - from) / column),
          each = (to - from) / many;
        for (let i = 0; i < many; i++) {
          let y = foot + GAP;
          for (let n = 0; y < top - 0.1; n++) {
            const own_ = HEIGHTS[Math.floor(hash(i + (from > post ? 50 : 0), n) * HEIGHTS.length)],
              upper = top - (y + own_) < 0.2 ? top : y + own_,
              x = from + i * each;
            box(color, [x + GAP / 2, x + each - GAP / 2], [y, upper - GAP], [deep - 0.02, deep]);
            if (detail < 2) box(frame, [x + each - 0.06, x + each - 0.04], [(y + upper) / 2 - 0.03, (y + upper) / 2 + 0.03], [deep, deep + 0.008]); // prettier-ignore
            y = upper;
          }
        }
      }
      box(frame, [post - POST / 2 + GAP, post + POST / 2 - GAP], [foot + GAP, top], [deep - 0.02, deep + 0.05]);
      box(own.bezel, [post - 0.17, post + 0.17], [1.28, 1.56], [deep + 0.05, deep + 0.056]);
      box(own.display, [post - 0.15, post + 0.15], [1.3, 1.54], [deep + 0.056, deep + 0.06]);
      box(band, [post - 0.17, post + 0.17], [0.96, 1.14], [deep + 0.05, deep + 0.08]);
      if (roof > 0) {
        const slope = metalBench(builder, own, own.canopy);
        slope.plate([0, high + 0.06, -0.06], [0, high + 0.2, deep + roof], wide + 0.4, 0.04, { across: [1, 0, 0] });
        for (const x of [-edge - 0.1, edge + 0.1]) box(frame, [x - 0.03, x + 0.03], [0, high + 0.17], [deep + roof - 0.18, deep + roof - 0.12]); // prettier-ignore
      }
    });
    return { screen: standAt(own, [post, 1.42, deep + 0.06]) };
  },
);
