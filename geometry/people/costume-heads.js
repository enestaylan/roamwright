/**
 * The heads of costumes: a large soft one worn over one's own, of no known character. A row of numbers makes a bear, a rabbit, a horned thing or one with
 * a fin, for who plays to the public in a square or hands out leaflets before a shop. With clothes of one colour and `skin` of the same (looks-today.js) the
 * whole figure is of one stuff.
 *
 * ```js
 * const bear = plushCostume({ name: 'bear', colour: 0x3f7fc1, face: 0xe9dcc0 });
 * const imp = plushCostume({ name: 'imp', colour: 0xb8322f, ears: 'horns', trim: 0x2b2320, snout: 0.2, eyes: 0.05 });
 * const hare = plushCostume({ name: 'hare', colour: 0xd9d2c4, ears: 'long', snout: 0.6, does: ['sell'] }); // before a shop, with leaflets
 * // `createStreetLife({ characters: [bear, imp, hare], ... })`, and a seat of `createOpenWalkers` with `role: 'beckon'` or 'sell'
 * ```
 *
 * @level part
 * @need somebody in a costume with a big soft head
 * @module
 */
import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { HEAD } from '../bodies/figure-bones.js';
import { C, TRS } from '../builder/primitives.js';

/**
 * How a costume's head is made.
 * @typedef {object} CostumeHead
 * @property {'round' | 'long' | 'horns' | 'fin' | 'none'} [ears='round'] What stands on it.
 * @property {number} [face=0xeee3cc] The colour of its muzzle and the inside of its ears, 0xrrggbb.
 * @property {number} [trim] The colour of horns, a fin and its nose; dark unless given.
 * @property {number} [snout=0.45] How far its muzzle stands out, 0 to 1.
 * @property {number} [eyes=0.042] The radius of its eyes, metres.
 * @property {number} [large=1] Its size beside the usual one, which is a third of a metre across.
 */

const DARK = 0x1a1718,
  PALE = 0xeee3cc,
  WHITE = C(0xf4f2ec),
  MOUTH = C(0x3a1518),
  MIDDLE = 1.71, // metres over the ground: the middle of the head
  HALF = [0.205, 0.225, 0.19], // half its breadth, height and depth
  EARS = {
    round: [{ at: [0.15, 0.17, 0], size: [0.075, 0.075, 0.035], lean: -0.6, lined: true }],
    long: [{ at: [0.08, 0.36, -0.02], size: [0.045, 0.19, 0.03], lean: -0.18, lined: true }],
    horns: [
      { at: [0.12, 0.21, 0.02], size: [0.036, 0.09, 0.036], lean: -0.5, ofTrim: true },
      { at: [0.165, 0.3, 0.02], size: [0.02, 0.055, 0.02], lean: 0.1, ofTrim: true },
    ],
    fin: [],
    none: [],
  };

/** For `carriedToday` (carried-today.js): each is given the kit, half the breadth of the shoulders, its colour, where the eyes are, and its {@link CostumeHead}. */
export const COSTUME_HEADS = Object.freeze({
  /** A large soft head that covers the wearer's own down to the shoulders. */
  'plush head'(
    { made, low, wool },
    _sx,
    colour,
    _eyes,
    { ears = 'round', face = PALE, trim = DARK, snout = 0.45, eyes = 0.042, large = 1 } = {},
  ) {
    if (!EARS[ears]) throw new RangeError(`Unknown ears "${ears}". Expected one of: ${Object.keys(EARS).join(', ')}`);
    const [round, up] = low ? [10, 6] : [32, 20],
      [pale, dark] = [C(face), C(trim)],
      // a ball about a place of the head, in shares of its size
      ball = (tint, [x, y, z], [wide, tall, deep], lean = 0) =>
        made.add(
          new THREE.SphereGeometry(1, round, up),
          tint,
          TRS(x * large, MIDDLE + y * large, z * large, wide * large, tall * large, deep * large, 0, 0, lean),
        );
    made.bone = HEAD;
    made.tv = wool;
    ball(colour, [0, 0, 0.01], HALF);
    // it is broad below, and hangs over the shoulders like a hood
    ball(colour, [0, -0.1, 0.01], [HALF[0] * 1.04, 0.15, HALF[2] * 1.02]);
    ball(dim(colour, 0.8), [0, -0.2, 0], [0.15, 0.06, 0.14]);
    const out = 0.12 + 0.12 * snout;
    ball(pale, [0, -0.055, out], [0.105, 0.078, 0.085]);
    ball(pale, [0, -0.1, out - 0.02], [0.075, 0.05, 0.075]);
    for (const { at, size, lean, lined, ofTrim } of EARS[ears])
      for (const side of [-1, 1]) {
        ball(ofTrim ? dark : colour, [at[0] * side, at[1], at[2]], size, lean * side);
        if (lined && !low)
          ball(pale, [at[0] * side, at[1] - 0.004, at[2] + size[2] * 0.62], [size[0] * 0.62, size[1] * 0.68, size[2] * 0.55], lean * side);
      }
    if (ears === 'fin') for (const [y, z, tall] of [[0.2, 0.08, 0.05], [0.25, 0, 0.08], [0.2, -0.1, 0.07], [0.09, -0.18, 0.06]]) ball(dark, [0, y, z], [0.014, tall, 0.055]); // prettier-ignore
    made.tv = 0;
    ball(dark, [0, -0.015, out + 0.075], [0.03, 0.021, 0.02]);
    if (!low) ball(MOUTH, [0, -0.088, out + 0.05], [0.05, 0.012, 0.03]);
    for (const side of [-1, 1]) {
      ball(WHITE, [0.075 * side, 0.06, 0.155], [eyes, eyes * 1.2, 0.03]);
      ball(C(DARK), [0.068 * side, 0.055, 0.174], [eyes * 0.5, eyes * 0.66, 0.018]);
    }
    made.bone = 0;
  },
});

/**
 * A whole costume of one soft stuff with its large head: who wears it is a character for `createStreetLife`'s `characters`.
 *
 * @param {CostumeHead & { name: string, colour: number, does?: string[], shoes?: number }} o Its name; its colour, 0xrrggbb; what who wears it does (['beckon'], who plays to the
 *   public); the colour of its shoes (that of its face); and what makes its head.
 * @returns {object} The character: a look as looks-today.js has them.
 */
export function plushCostume({ name, colour, does = ['beckon'], shoes, ...head }) {
  return {
    ...{ name, does, skin: colour, hairStyle: 'crew', w: 1.16 },
    wears: [
      { cut: 'shoes', colour: shoes ?? head.face ?? PALE, kind: 'sneaker', worn: 0 },
      { cut: 'trousers', colour, worn: 0, knee: 1.3, ankle: 1.3 },
      { cut: 'jersey', colour, worn: 0, hem: 0.9 },
    ],
    has: [['plush head', colour, head]],
  };
}
