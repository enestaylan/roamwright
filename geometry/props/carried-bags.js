/**
 * Bags of today where people put them down: a pack for the day, a long bag for sport, a bag of cloth. One part makes them all, by its measures.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { carriedBag } from 'roamwright/geometry/props/carried-bags.js';
 *
 * carriedBag(new GeometryBuilder(), { color: 0x2f4a6a }); // a pack for the day
 * carriedBag(new GeometryBuilder(), { wide: 0.58, high: 0.28, deep: 0.27, zip: 'along', handles: 0.16, straps: 0, pocket: 0 }); // for sport
 * carriedBag(new GeometryBuilder(), { wide: 0.38, high: 0.38, deep: 0.1, zip: 'none', handles: 0.24, straps: 0, pocket: 0 }); // of cloth
 * ```
 *
 * It stands on its foot, its pocket to +z, its shoulder straps to -z.
 *
 * @level part
 * @need a backpack, a sports bag or a cloth bag put down on a floor or a bench
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { softBody } from './pack-parts.js';
import { timber } from './timber.js';
import { bentRod } from './turned.js';

// Up the bag, as `softBody` takes it: one that is full to its top, and one that falls in over what is in it.
const FULL = [[0, 0.82, 0.8], [0.06, 0.96, 0.96], [0.35, 1, 1], [0.7, 0.96, 0.92], [0.9, 0.8, 0.7], [1, 0.5, 0.38]], // prettier-ignore
  SLACK = [[0, 0.84, 0.9], [0.06, 0.96, 1], [0.35, 1, 0.85], [0.7, 0.97, 0.45], [1, 0.95, 0.2]]; // prettier-ignore

/** A bag put down. Joints: `top`; `strap`, the middle of its handle, that it hangs by. */
export const carriedBag = definePart(
  'carriedBag',
  {
    wide: [0.31, 0.08, 1.4, 'm'],
    high: [0.45, 0.08, 1.2, 'm'],
    deep: [0.19, 0.03, 0.8, 'm'],
    slack: [0, 0, 1], // 0 for a bag full to its top, 1 for one that falls in over what is in it
    pocket: [0.45, 0, 0.9], // how high the pocket before it is, a share of its height; 0 for none
    zip: ['over'], // 'over' its top from side to side as on a pack, 'along' its top, or 'none'
    handles: [0.05, 0, 0.7, 'm'], // how far its handles stand up or hang over; 0 for none
    straps: [0.055, 0, 0.2, 'm'], // how broad those for the shoulders are; 0 for none
    of: ['cloth'],
    color: [0x2e3a4c],
    trim: [null], // of its pocket; null, a little darker than the bag
    webbing: [0x1f2124], // straps, handles and zip
  },
  (into, own) => {
    const { wide, high, deep, slack, pocket, zip, handles, straps, of, detail, seed } = own,
      chance = mulberry32(seed),
      made = { around: detail ? 8 : 16, chance, crease: detail ? 0 : 0.012 + 0.03 * slack },
      cloth = C(own.color),
      trim = own.trim === null ? cloth.map(value => value * 0.78) : C(own.trim),
      dark = C(own.webbing),
      rows = FULL.map(([share, broad, thick], i) => {
        const [, loose, thin] = SLACK[Math.min(i, SLACK.length - 1)];
        return [share, broad + (loose - broad) * slack, thick + (thin - thick) * slack];
      });
    within(into, of, own, builder => {
      softBody(builder, [0, 0, 0], [wide, high, deep], { ...made, rows, color: cloth });
      if (pocket)
        softBody(builder, [0, high * 0.05, deep * 0.46], [wide * 0.78, high * pocket, deep * 0.36], { ...made, rows: FULL, color: trim });
      if (detail > 1) return;
      const rod = (points, thick) => bentRod(builder, points, { thick, sides: detail ? 3 : 5, across: [0, 0, 1] }, dark);
      if (zip === 'over' && !detail)
        rod(
          [[-0.485, 0.42], [-0.47, 0.7], [-0.385, 0.9], [-0.2, 0.985], [0, 1.005], [0.2, 0.985], [0.385, 0.9], [0.47, 0.7], [0.485, 0.42]].map(([u, v]) => [u * wide, v * high, deep * 0.22]), // prettier-ignore
          0.007,
        );
      if (zip === 'along' && !detail) rod([[-0.4, 0.93], [-0.2, 1.01], [0.2, 1.01], [0.4, 0.93]].map(([u, v]) => [u * wide, v * high, 0]), 0.009); // prettier-ignore
      if (handles) {
        // two of them, that have fallen to the side as they will
        for (const side of handles < 0.08 ? [0] : [-1, 1]) {
          const lean = side * handles * (0.45 + 0.4 * chance()),
            half = Math.min(0.24 * wide, Math.max(0.05, handles * 0.5));
          rod(
            [[-half, 0], [-half * 0.95, 0.6], [-half * 0.6, 0.95], [half * 0.6, 0.95], [half * 0.95, 0.6], [half, 0]].map(([x, up]) => [
              x,
              high * 0.95 + handles * up * 0.9,
              side * deep * 0.12 + lean * up,
            ]), // prettier-ignore
            0.014,
          );
        }
      }
      if (straps)
        for (const side of [-1, 1]) {
          const x = side * wide * 0.24,
            line = [[x * 0.7, high * 0.95, -deep * 0.3], [x, high * 0.84, -deep * 0.66], [x * 1.15, high * 0.5, -deep * 0.76], [x * 1.3, high * 0.2, -deep * 0.62], [x * 1.4, high * 0.06, -deep * 0.44]]; // prettier-ignore
          for (let i = 1; i < line.length; i++)
            timber(builder, line[i - 1], line[i], { wide: straps, thick: 0.012, across: [1, 0, 0], ease: 0, step: Infinity }, dark);
        }
    });
    return { top: standAt(own, [0, high, 0], wide * 0.8, deep * 0.6), strap: standAt(own, [0, high * 0.95 + handles, 0]) };
  },
);
