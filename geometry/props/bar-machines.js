/**
 * The machines that stand on the back bar of a coffee house beside its espresso machine: a brewer of filter coffee with its two urns, a press that squeezes
 * oranges in a glass front, and the quick oven sandwiches are warmed in.
 *
 * ```js
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * buildThing(into, 'filterBrewer', { urns: 2, y: 0.9 });
 * buildThing(into, 'orangePress', { y: 0.9 });
 * buildThing(into, 'snackOven', { y: 0.9 });
 * ```
 *
 * @level part
 * @need a filter coffee brewer, an orange press, a small quick oven
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { sidesFor, turned } from './turned.js';

const STEEL = 0xa9abaa,
  DARK = 0x232426;

/** A brewer: a grey head with its panel, under it the baskets, and before a steel back its urns with a tap each. Its joint: the middle of its foot. */
export const filterBrewer = definePart(
  'filterBrewer',
  {
    urns: [2, 1, 4],
    each: [0.2, 0.12, 0.5, 'm'],
    high: [0.78, 0.4, 1.4, 'm'],
    deep: [0.46, 0.25, 0.9, 'm'],
    metal: [STEEL],
    dark: [DARK],
  },
  (into, own) => {
    const { urns, each, high, deep, metal, dark, detail } = own,
      half = (urns * each + 0.04) / 2,
      back = -deep / 2,
      ease = { ease: detail ? 0 : 0.008 };
    within(into, 'iron', own, builder => {
      const steel = metalBench(builder, own, metal),
        black = metalBench(builder, own, dark);
      steel.casing([-half, 0, back], [half, 0.05, -back], ease);
      steel.casing([-half, 0.05, back], [half, high * 0.72, back + 0.13], ease);
      steel.casing([-half, high * 0.72, back], [half, high, -back - 0.06], ease);
      if (detail < 2) black.casing([-half + 0.03, high * 0.8, -back - 0.062], [half - 0.03, high * 0.92, -back - 0.056]);
      for (let i = 0; i < urns; i++) {
        const x = (i - (urns - 1) / 2) * each,
          width = each / 2 - 0.008,
          front = -back - 0.07;
        black.casing([x - width * 0.8, high * 0.6, back + 0.15], [x + width * 0.8, high * 0.72, front - 0.02], ease);
        steel.casing([x - width, 0.05, back + 0.14], [x + width, high * 0.56, front], ease);
        if (detail > 1) continue;
        black.tube([[x, high * 0.14, front], [x, high * 0.14, front + 0.05], [x, high * 0.08, front + 0.055]], { thick: 0.018, bend: 0.01 }); // prettier-ignore
        steel.tube([[x + width * 0.55, high * 0.12, front + 0.012], [x + width * 0.55, high * 0.5, front + 0.012]], { thick: 0.01 }); // prettier-ignore
      }
    });
    return {};
  },
);

/** A press for oranges: a steel case whose front is a window on the fruit between its drums, a spout, and two bins for the peel. Its joint: the middle of its foot. */
export const orangePress = definePart(
  'orangePress',
  {
    wide: [0.46, 0.25, 1, 'm'],
    high: [0.76, 0.4, 1.6, 'm'],
    deep: [0.42, 0.25, 0.9, 'm'],
    fruit: [0xe08a1e],
    metal: [STEEL],
    dark: [DARK],
  },
  (into, own) => {
    const { wide, high, deep, fruit, metal, dark, detail, seed } = own,
      [half, front] = [wide / 2, deep / 2],
      ease = { ease: detail ? 0 : 0.012 },
      chance = mulberry32(seed * 17 + 3),
      [low, top] = [high * 0.34, high * 0.86];
    within(into, 'iron', own, builder => {
      const steel = metalBench(builder, own, metal),
        black = metalBench(builder, own, dark);
      steel.casing([-half, 0, -front], [half, low, front - 0.12], ease);
      for (const side of [-1, 1]) steel.casing([side * half - (side > 0 ? wide * 0.3 : 0), 0.02, front - 0.13], [side * half + (side < 0 ? wide * 0.3 : 0), low * 0.92, front], ease); // prettier-ignore
      black.casing([-half, low, -front], [half, top, 0], ease);
      steel.casing([-half, top, -front], [half, high, front - 0.03], ease);
      for (const side of [-1, 1]) steel.casing([side * half - 0.012, low, 0], [side * half + 0.012, top, front - 0.05], {});
      steel.tube([[0, low + 0.02, 0], [0, low + 0.01, front - 0.06], [0, low - 0.05, front - 0.05]], { thick: 0.022, bend: 0.02 }); // prettier-ignore
    });
    within(into, 'polished', own, builder => {
      const [columns, rows, size] = detail ? [2, 2, 0.055] : [3, 3, 0.042];
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < columns; i++) {
          const x = (i - (columns - 1) / 2) * size * 2.25 + (row % 2 ? size * 0.5 : -size * 0.4),
            y = low + 0.05 + row * size * 2.05;
          turned(builder, [[0.001, y], [size * 0.8, y + size * 0.35], [size, y + size], [size * 0.8, y + size * 1.65], [0.001, y + size * 2]], { at: [x, 0, 0.07 + 0.02 * chance()], sides: sidesFor(size, detail) }, C(fruit, 0.12, chance)); // prettier-ignore
        }
    });
    return {};
  },
);

/** An oven for a counter: a dark case with a rounded front, a bowed bar to open it by, a knob and a lit window that tells the seconds. Its joint: the middle of its foot. */
export const snackOven = definePart(
  'snackOven',
  {
    wide: [0.42, 0.25, 1, 'm'],
    high: [0.56, 0.3, 1.2, 'm'],
    deep: [0.56, 0.3, 1, 'm'],
    color: [0x3f4346],
    metal: [STEEL],
    lit: [0x9fc4d8],
  },
  (into, own) => {
    const { wide, high, deep, color, metal, lit, detail } = own,
      [half, front] = [wide / 2, deep / 2],
      ease = { ease: detail ? 0 : 0.018 },
      split = high * 0.68;
    within(into, 'iron', own, builder => {
      const body = metalBench(builder, own, color),
        steel = metalBench(builder, own, metal),
        shown = metalBench(builder, own, lit);
      body.casing([-half, 0.03, -front], [half, high, front - 0.05], ease);
      body.casing([-half + 0.004, 0.05, front - 0.05], [half - 0.004, split, front], ease);
      body.casing([-half + 0.004, split + 0.008, front - 0.05], [half - 0.004, high - 0.004, front - 0.012], ease);
      for (const side of [-1, 1]) for (const end of [-1, 1]) steel.tube([[side * (half - 0.05), 0, end * (front - 0.09)], [side * (half - 0.05), 0.035, end * (front - 0.09)]], { thick: 0.035 }); // prettier-ignore
      steel.tube([[-half + 0.03, split - 0.045, front], [-half + 0.045, split - 0.055, front + 0.045], [0, split - 0.03, front + 0.055], [half - 0.045, split - 0.055, front + 0.045], [half - 0.03, split - 0.045, front]], { thick: 0.024, bend: 0.03 }); // prettier-ignore
      if (detail > 1) return;
      steel.tube([[-half + 0.09, (split + high) / 2, front - 0.012], [-half + 0.09, (split + high) / 2, front + 0.014]], { thick: 0.075 }); // prettier-ignore
      shown.casing([-0.03, split + 0.05, front - 0.014], [half * 0.5, high - 0.035, front - 0.009]);
    });
    return {};
  },
);
