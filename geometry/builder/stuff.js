/**
 * The colour of a part, and what it is made of where that is said.
 *
 * ```js
 * const into = new GeometryBuilder();
 * const leather = paint(into, { color: 0x69493d, of: 'leather', worn: 0.4 }); // the color a shape of this builder takes
 * ```
 *
 * @level matter
 * @need a color for a part, or a stuff with its wear
 * @module
 */
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { C } from './primitives.js';

/**
 * A colour as a part may be told it: sRGB hex; a linear colour, `[r, g, b]`, handed on as it is, which a body's builder may know as a stuff
 * of its bearer's own (their leather, their steel); or a stuff, `{ color, of: 'iron', worn: 0.6 }`, `of` one of garment-tags.js's kinds and
 * `worn` from 0, new, to 1.
 *
 * @typedef {number | number[] | { color: number, of: string, worn?: number }} Stuff
 */

/**
 * A stuff as a builder takes it, which is told what it is made of if it keeps that.
 *
 * @param {object} into The builder.
 * @param {Stuff} stuff
 * @returns {number[]} The linear colour.
 */
export function paint(into, stuff) {
  if (typeof stuff === 'number') return C(stuff);
  if (Array.isArray(stuff)) {
    // no light is that strong: these are colours in a list, which would be drawn as one garish one
    if (stuff.some(channel => channel > 255))
      throw new Error(
        `One colour is asked for here, and a list of ${stuff.length} is given. An array is the red, green and blue of one linear colour.`,
      );
    return stuff;
  }
  const { color, of, worn = 0 } = stuff;
  if (!(of in KIND)) throw new Error(`No stuff is named "${of}". There are ${Object.keys(KIND).join(', ')}.`);
  const linear = C(color);
  into.tags?.set(linear, garmentTag(worn, KIND[of]));
  return linear;
}

/**
 * The linear colours of all the stuffs a tool's part was told, by their names.
 *
 * @param {object} into The builder.
 * @param {Object<string, Stuff>} own What the part was told; of it `wood`, `iron`, `edge`, `steel`, `leather` and `metal` are read.
 * @returns {Object<string, number[]>}
 */
export const stuffsOf = (into, own) =>
  Object.fromEntries(['wood', 'iron', 'edge', 'steel', 'leather', 'metal'].filter(k => k in own).map(k => [k, paint(into, own[k])]));
