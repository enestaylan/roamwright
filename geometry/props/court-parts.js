/**
 * The stone things of a court: a seat turned like the drum of a column, and a basin filled to its brim.
 *
 * ```js
 * import { brimBasin, drumSeat } from 'roamwright/geometry/props/court-parts.js';
 *
 * drumSeat(into, { wide: 0.45, high: 0.45, color: 0x222426 }); // a stool of black marble
 * drumSeat(into, { wide: 0.9, high: 0.4, waist: 0.8, of: 'polished' }); // for two in a museum's hall
 * brimBasin(into, { wide: 1.5, deep: 8 }); // still water before a door
 * brimBasin(into, { wide: 0.8, high: 0.9, color: 0xd8d0c0 }); // a font, a birds' bath, a stand to wash one's hands at
 * ```
 *
 * @level part
 * @need stone stools or still water in a court, a garden or a hall
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { timber } from './timber.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turnedAt } from './turned.js';

/** A round seat. Joint: `top`. */
export const drumSeat = definePart(
  'drumSeat',
  {
    wide: [0.45, 0.15, 3, 'm'],
    high: [0.45, 0.1, 1.5, 'm'],
    waist: [1, 0.4, 1.3], // how wide it is half way up, as a share of its top
    ease: [0.012, 0.002, 0.08, 'm'], // its worn edges
    of: ['stone'], // or 'polished', 'wood', 'cloth'
    color: [0x9a958a],
  },
  (into, own) => {
    const { wide, high, waist, ease, of, color, detail } = own,
      radius = wide / 2,
      side = [[0, 0], [radius - ease, 0], [radius, ease], [radius * waist, high / 2], [radius, high - ease], [radius - ease, high], [0, high + 0.003]]; // prettier-ignore
    within(into, of, own, builder => turnedAt(builder, [0, 0, 0], side, { sides: sidesFor(radius, detail) }, C(color)));
    return { top: standAt(own, [0, high, 0], wide, wide) };
  },
);

/** A low block of stone with water that stands level with its rim. Joints: `water`, `rim`. */
export const brimBasin = definePart(
  'brimBasin',
  {
    wide: [1.5, 0.3, 12, 'm'],
    deep: [null, 0.3, 40, 'm'], // null, as deep as it is wide
    high: [0.4, 0.05, 2, 'm'],
    rim: [0.14, 0.02, 1, 'm'],
    low: [0.012, 0, 0.5, 'm'], // how far the water stands under the rim
    ease: [0.012, 0, 0.1, 'm'],
    of: ['polished'],
    color: [0x26292b],
    water: [0x1d2b30],
  },
  (into, own) => {
    const { wide, high, rim, low, ease, of, color, water } = own,
      deep = own.deep ?? wide;
    within(into, of, own, builder => {
      const block = ([x, z], [across, along], [from, to], paint, edge = ease) =>
        timber(builder, [x, from, z], [x, to, z], { wide: across, thick: along, ease: edge, end: 1, tones: [0.95, 1] }, C(paint));
      for (const side of [-1, 1]) {
        block([(side * (wide - rim)) / 2, 0], [rim, deep], [0, high], color);
        block([0, (side * (deep - rim)) / 2], [wide - rim * 2, rim], [0, high], color);
      }
      block([0, 0], [wide - rim * 1.6, deep - rim * 1.6], [high * 0.3, high - low], water, 0);
    });
    return { water: standAt(own, [0, high - low, 0], wide - rim * 2, deep - rim * 2), rim: standAt(own, [0, high, 0], wide, deep) };
  },
);
