/**
 * What a home of today has that no other room does: a washing machine or a dryer, a column with an oven and a microwave in it, a bed on drawers. Each stands
 * upright at its joint, x across and its front to +z; the bed lies along z, its head to -z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { frontLoader } from 'roamwright/geometry/props/dwelling-parts.js';
 *
 * const into = new GeometryBuilder();
 * frontLoader(into, { ajar: 0.6 }); // its round door stands open
 * ```
 *
 * @level part
 * @need a washing machine, a dryer, a built-in oven with a microwave, a bed with drawers under it
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { OVER, UNDER, joinersBench, standAt, within } from './craft.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { turnedAt } from './turned.js';

const ENAMEL = 0xeceded,
  DARK = 0x17191b,
  DIGITS = 0x9fd8ff,
  PANE = 0x3a4043,
  MAPLE = 0xd9bd92,
  ROUND = [40, 20, 10], // sides of what is turned, by detail
  PROUD = 0.004; // metres a pane or a switch stands before the sheet it is let into

const facing = (x, y, z) => new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z);

/** A machine that washes or dries behind a round door in its front. Joints: `top`, on which another stands, and `door`, the middle of the opening. */
export const frontLoader = definePart(
  'frontLoader',
  {
    wide: [0.6, 0.3, 1.5, 'm'],
    deep: [0.58, 0.3, 1.5, 'm'],
    high: [0.85, 0.4, 2, 'm'],
    dries: [false], // a dryer: a grille at its foot in place of the drawer for the powder
    door: [0.42, 0.1, 1.2, 'm'], // across its round door
    ajar: [0, 0, 1], // how far that stands open, 1 a right angle
    lit: [false], // the figures of one that runs
    color: [ENAMEL],
    trim: [0xc9cdcf], // the ring of its door
  },
  (into, own) => {
    const { wide, deep, high, dries, door, ajar, lit, color, trim, detail } = own,
      [x, z, reach] = [wide / 2, deep / 2, door / 2],
      panel = high - 0.13,
      middle = Math.min(panel - reach - 0.03, high * 0.47),
      sides = ROUND[detail],
      turn = ajar * (Math.PI / 2),
      // the door turns about its left edge
      hung = facing(reach, 0, 0)
        .premultiply(new Matrix4().makeRotationY(-turn))
        .premultiply(new Matrix4().makeTranslation(-reach, middle, z + PROUD));
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x, 0.02, -z], [x, high, z]);
      if (detail < 2) {
        casing([-x + 0.01, panel, z], [x - 0.01, panel + 0.004, z + 0.002], { tone: 0.7 }); // the joint under its switches
        if (!dries) casing([-x + 0.03, panel + 0.025, z], [-x + 0.19, high - 0.025, z + 0.006], { tone: 0.97 });
        turnedAt(builder, facing(0.03, (panel + high) / 2, z), [[0.03, 0], [0.026, 0.022], [0, 0.022]], { sides: sides / 2 }, C(trim)); // prettier-ignore
      }
      turnedAt(builder, hung, [[reach, 0], [reach, 0.02], [reach - 0.02, 0.035], [reach - 0.055, 0.03], [reach - 0.06, 0.012]], { sides }, C(trim)); // prettier-ignore
    });
    within(into, 'cloth', own, builder => {
      const { casing } = metalBench(builder, own, DARK);
      casing([-x + 0.03, 0, -z + 0.03], [x - 0.03, 0.02, z - 0.03], { against: OVER });
      casing([x - 0.21, panel + 0.035, z], [x - 0.1, high - 0.035, z + PROUD]);
      if (dries && detail < 2)
        for (let i = 0; i < 5; i++) casing([x - 0.24, 0.05 + i * 0.016, z], [x - 0.05, 0.058 + i * 0.016, z + 0.003]);
      // the drum behind the door, seen through its glass or, where that stands open, by itself
      turnedAt(builder, facing(0, middle, z), [[reach - 0.05, PROUD / 2], [0, PROUD / 2]], { sides }, C(DARK)); // prettier-ignore
      turnedAt(builder, hung, [[reach - 0.06, 0.012], [reach * 0.55, 0.045], [0, 0.05]], { sides }, C(PANE)); // prettier-ignore
    });
    if (lit && !detail)
      within(into, 'glow', own, builder =>
        metalBench(builder, own, DIGITS).casing([x - 0.18, panel + 0.055, z + PROUD], [x - 0.13, high - 0.055, z + PROUD + 0.002]),
      );
    return { top: standAt(own, [0, high, 0], wide, deep), door: standAt(own, [0, middle, z], door, 0) };
  },
);

/** An oven under a microwave, let into a tall cupboard: it is set into the front of the case below it. Joint: `top`. */
export const ovenPair = definePart(
  'ovenPair',
  {
    wide: [0.6, 0.3, 1.5, 'm'],
    deep: [0.58, 0.2, 1.5, 'm'],
    oven: [0.6, 0.2, 1.2, 'm'], // how high the oven is
    microwave: [0.39, 0, 1, 'm'], // and what is over it, 0 for none
    lit: [true], // their clocks
    color: [STEEL],
    casing: [0x8f3a24], // the cupboard they stand in
  },
  (into, own) => {
    const { wide, deep, oven, microwave, lit, color, casing: wood, detail } = own,
      [x, z, high] = [wide / 2, deep / 2, oven + microwave],
      units = [[0, oven], ...(microwave ? [[oven, high]] : [])];
    within(into, 'polished', own, builder => {
      metalBench(builder, own, wood).casing([-x, 0, -z], [x, high, z - 0.02], { against: UNDER });
      const { casing, tube } = metalBench(builder, own, color);
      for (const [low, top] of units) {
        casing([-x + 0.012, low + 0.012, z - 0.02], [x - 0.012, top - 0.012, z]);
        if (detail < 2)
          tube([[-x + 0.07, top - 0.13, z], [-x + 0.07, top - 0.13, z + 0.04], [x - 0.07, top - 0.13, z + 0.04], [x - 0.07, top - 0.13, z]], { thick: 0.016, bend: 0.012 }); // prettier-ignore
      }
      if (detail < 2)
        for (const s of [-1, 1])
          turnedAt(builder, facing(s * 0.17, oven - 0.06, z), [[0.022, 0], [0.018, 0.02], [0, 0.02]], { sides: ROUND[detail] / 2 }, C(color)); // prettier-ignore
    });
    within(into, 'cloth', own, builder => {
      const { casing } = metalBench(builder, own, DARK);
      for (const [low, top] of units) {
        casing([-x + 0.05, low + 0.05, z], [x - 0.05, top - 0.16, z + PROUD]);
        casing([-0.07, top - 0.085, z], [0.07, top - 0.04, z + PROUD]);
      }
    });
    if (lit && !detail)
      within(into, 'glow', own, builder => {
        const { casing } = metalBench(builder, own, DIGITS);
        for (const [, top] of units) casing([-0.03, top - 0.07, z + PROUD], [0.03, top - 0.055, z + PROUD + 0.002]);
      });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

const turnedBy = (own, turn) => standAt(own, [0, 0, 0], 0, 0, { turn }).at;

/** The box a bed of today lies on, with drawers in one or both long sides, a board at its head and one along the wall. Joint: `beds`, as `bedstead` has them. */
export const drawerBase = definePart(
  'drawerBase',
  {
    wide: [0.95, 0.5, 3, 'm'],
    long: [2, 1, 3, 'm'],
    high: [0.34, 0.1, 1, 'm'], // to what the mattress lies on
    drawers: [2, 0, 6], // along a side
    open: [0, 0, 1], // how far the first is drawn out
    headboard: [0.5, 0, 2, 'm'], // over the box; 0 for none
    sideboard: [0.3, 0, 2, 'm'], // the board along the wall, likewise
    side: [1, -1, 1], // on which side its drawers are: 1 to +x, -1 to -x, 0 on both
    head: [0, -1, 1], // 0: its head to the wall behind it; -1 or 1: it lies along that wall, its head to the left or to the right, its drawers to the room
    wood: [MAPLE],
    wear: [0.2, 0, 1],
  },
  (into, told) => {
    const own = told.head ? { ...told, side: Math.sign(told.head), at: turnedBy(told, (-Math.sign(told.head) * Math.PI) / 2) } : told,
      { wide, long, high, drawers, open, headboard, sideboard, side, wood, detail } = own,
      [x, z] = [wide / 2, long / 2],
      each = (long - 0.04) / Math.max(1, drawers);
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        thick = 0.022;
      board([0, 0.04, 0], [0, high, 0], wide - 0.05, long - 0.05, { tone: 0.82 });
      for (const s of side ? [side] : [-1, 1])
        for (let i = 0; i < drawers; i++) {
          const middle = -z + 0.02 + (i + 0.5) * each,
            out = i ? 0 : open * (wide * 0.55),
            face = s * (x - thick / 2 + out);
          board([face, 0.05, middle], [face, high - 0.015, middle], thick, each - 0.012);
          if (out > 0.02 && !detail) {
            for (const e of [-1, 1]) board([s * (x - 0.02), 0.13, middle + e * (each / 2 - 0.03)], [face, 0.13, middle + e * (each / 2 - 0.03)], 0.014, 0.15); // prettier-ignore
            board([s * (x - 0.02), 0.065, middle], [face, 0.065, middle], each - 0.05, 0.01);
          }
        }
      if (headboard) board([0, 0, -z + thick / 2], [0, high + headboard, -z + thick / 2], wide, thick);
      if (sideboard && side) board([-side * (x - thick / 2), 0, thick / 2], [-side * (x - thick / 2), high + sideboard, thick / 2], thick, long - thick); // prettier-ignore
    });
    return { beds: [standAt(own, [0, high, 0.011], wide - 0.04, long - 0.04)] };
  },
);
