/**
 * Where a cable goes over a ship's side and is made fast: two cheeks of oak that stand out over the rail with a roller between them, and a bitt
 * inboard with the cable's turns on it. A quay, a well's head or a tower's hoist can have them as well.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { cableBitt, cableCheeks } from 'roamwright/geometry/props/ship-cable.js';
 *
 * const into = new GeometryBuilder();
 * const { lead } = cableCheeks(into, { at: standing(4, 2.9, 0, Math.PI / 2) }); // out over +x
 * cableBitt(into, { at: standing(3, 2, 0), from: [1.2, 1, 0] });
 * ```
 *
 * @level part
 * @need a cable's way over a rail and the post it is made fast on: a fairlead, a roller, a bitt with rope wound round it
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { ropeTurns } from './rope-parts.js';
import { bentRod } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const OAK = 0x664838,
  HEMP = 0x9a825f;

/** Two cheeks out over the edge the joint stands on, towards its front, knees under them, a roller between. Joint: `lead`, where the cable goes down. */
export const cableCheeks = definePart(
  'cableCheeks',
  {
    out: [0.4, 0.05, 4, 'm'], // how far over the edge
    inboard: [0.5, 0, 4, 'm'],
    apart: [0.14, 0.02, 2, 'm'], // clear between them
    high: [0.2, 0.02, 1, 'm'],
    thick: [0.09, 0.01, 0.6, 'm'],
    knee: [0.5, 0, 4, 'm'], // how far down the side their knees reach; 0 for none
    roller: [0.16, 0.02, 1, 'm'],
    wear: [0.6, 0, 1],
    wood: [OAK],
  },
  (into, own) => {
    const { out, inboard, apart, high, thick, knee, roller, wood, detail } = own;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const side of [-1, 1]) {
        const x = (side * (apart + thick)) / 2;
        board([x, high / 2, -inboard], [x, high / 2, out + roller * 0.7], high, thick, { across: [0, 1, 0] });
        if (knee) board([x, 0, out * 0.75], [x, -knee, 0], thick, thick * 1.2, { across: [1, 0, 0], tone: 0.9 });
      }
      const half = apart / 2 + thick * 1.25;
      bentRod(builder, [[-half, high * 0.55, out], [half, high * 0.55, out]], { thick: roller, across: [0, 1, 0], sides: sidesFor(roller / 2, detail) }, C(wood, 0).map(v => v * 0.72)); // prettier-ignore
    });
    return { lead: standAt(own, [0, high * 0.55 + roller / 2, out], apart, roller) };
  },
);

/** A post with a cable's turns on it, and the cable's end to where it comes `from`. Joint: `top`. */
export const cableBitt = definePart(
  'cableBitt',
  {
    wide: [0.21, 0.02, 2, 'm'],
    high: [1.13, 0.1, 6, 'm'],
    turns: [3.2, 0.5, 30],
    turned: [0.62, 0, 1], // how far up the lowest turn is, a share of its height
    thick: [0.078, 0.004, 0.6, 'm'], // the cable
    from: [null], // `[x, y, z]` metres in its own frame, where the cable comes from; turns alone, if not said
    wear: [0.6, 0, 1],
    wood: [OAK],
    cord: [HEMP],
  },
  (into, own) => {
    const { at, bone, wide, high, turns, thick, from, wood, cord, detail, seed } = own,
      low = own.turned * high,
      upon = new Matrix4().makeTranslation(0, low, 0);
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      board([0, 0, 0], [0, high, 0], wide, wide);
      board([0, high, 0], [0, high + wide * 0.3, 0], wide * 1.3, wide * 1.3, { tone: 1.08 });
      if (!from) return;
      const side = (wide * Math.SQRT1_2 + thick / 2) * (from[0] < 0 ? 1 : -1),
        start = low + turns * thick * 0.96;
      bentRod(builder, [from, [from[0] * 0.5, (from[1] + start) / 2 - 0.04, from[2] * 0.5 + side * 0.5], [0, start, side]], { thick, sides: sidesFor(thick / 2, detail), twist: 0.24 }, C(cord)); // prettier-ignore
    });
    ropeTurns(into, { at: at ? at.clone().multiply(upon) : upon, bone, detail, seed, wide: wide * 1.2, turns, thick, cord });
    return { top: standAt(own, [0, high + wide * 0.3, 0], wide * 1.3, wide * 1.3) };
  },
);
