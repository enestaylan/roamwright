/**
 * The irons a prisoner wears: a strap round the waist, cuffs on wrists and ankles, and a press that holds the jaw shut.
 *
 * ```js
 * const into = new GeometryBuilder();
 * shackles(into, { ankles: false, iron: 0x7a4a2c }); // on a person at rest
 * ```
 *
 * @level part
 * @need a prisoner's irons, or some of them
 * @module
 */
import { definePart, inFrame } from '../builder/assemble.js';
import { BELT, FORE_L, FORE_R, HEAD, SHIN_L, SHIN_R } from '../bodies/figure-bones.js';
import { TRS, plainUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { loft } from './figure-sculpt.js';

// each band: how high its lower edge is, half its breadth and depth, and how high it is itself (metres on a person of size 1)
const WAIST = [1.01, 0.182, 0.139, 0.077],
  WRIST = [0.87, 0.047, 0.048, 0.047],
  ANKLE = [0.156, 0.065, 0.077, 0.045],
  ANKLES_APART = 0.109, // each from the middle
  WRIST_WITHIN = 0.018, // how much nearer the middle a wrist hangs than its shoulder
  // the press lies close under the cheekbones, by so much under the middle of the head, between the pins it turns on
  JAW = { under: 0.067, ahead: 0.002, wide: 0.073, deep: 0.093, high: 0.021 },
  PIN = { apart: 0.071, under: 0.056, ahead: 0.013, thick: 0.011, round: 0.021 };

/**
 * Shackles on a body that stands in its rest pose, each band on the bone it goes with. The chain to a wall or to the next prisoner is not
 * theirs. In a figure builder's `wear`: `shackles(fig.body, { shoulder: fig.sx, head: fig.HY, detail: fig.lod })`. `shoulder` is how far
 * each stands from the middle and `head` how high the middle of the head is; `waist`, `wrists`, `ankles` and `jaw` leave one out as false.
 */
export const shackles = definePart(
  'shackles',
  {
    shoulder: [0.2, 0.05, 1, 'm'],
    head: [1.68, 0.3, 5, 'm'],
    waist: [true],
    wrists: [true],
    ankles: [true],
    jaw: [true],
    iron: [0x595650],
    strap: [0x55483d],
  },
  (into, { at, detail, shoulder, head, waist, wrists, ankles, jaw, ...own }) => {
    const iron = paint(into, own.iron),
      sides = detail ? 8 : 16,
      band = (x, z, [y, wide, deep, high], bone, color) =>
        loft(
          into,
          x,
          y,
          z,
          [0, high].map(up => [up, wide, deep, 0, 0, color, bone]),
          sides,
        );
    inFrame(into, { at }, () => {
      if (waist) band(0, 0, WAIST, BELT, paint(into, own.strap));
      for (const side of [-1, 1]) {
        if (wrists) band(side * (shoulder - WRIST_WITHIN), 0, WRIST, side < 0 ? FORE_L : FORE_R, iron);
        if (ankles) band(side * ANKLES_APART, 0, ANKLE, side < 0 ? SHIN_L : SHIN_R, iron);
      }
      if (!jaw) return;
      band(0, JAW.ahead, [head - JAW.under, JAW.wide, JAW.deep, JAW.high], HEAD, iron);
      into.bone = HEAD;
      for (const side of [-1, 1])
        into.add(plainUnitShapes().sph, iron, TRS(side * PIN.apart, head - PIN.under, PIN.ahead, PIN.thick, PIN.round, PIN.round));
    });
    return {};
  },
);
