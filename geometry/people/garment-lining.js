/**
 * The inner side of a garment, drawn where one looks into it: the whole of one that nobody wears (garment-part.js), and of one that is worn the
 * part near a hem that hangs loose, where past the tail of a shirt one sees the inside of its other side.
 *
 * @level part
 * @module
 */
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { putOn } from './garment-finish.js';

const IN = 0.004, // how far within its cloth a garment's inner side lies (metres),
  LIGHT = 0.5; // and how light that is, of its outer side

/**
 * Draws the inner side of a piece of clothing.
 *
 * @param {object} into The builder the piece is written into.
 * @param {{ at: Float64Array, normal: Float64Array }} made The piece as it hangs on its wearer (garment-fit.js).
 * @param {object} finish What goes for everyone who wears it (garment-finish.js, `finished`): of all of it that shall have an inner side.
 * @param {object} build The wearer's build (body-build.js).
 * @param {object} o
 * @param {number[]} o.colour The cloth's, linear.
 * @param {string} o.kind What it is made of (garment-tags.js, KIND).
 * @param {number} [o.below=Infinity] Under which height it is drawn, metres.
 */
export function addLining(into, made, finish, build, { colour, kind, below = Infinity }) {
  const { kept, corners, follows, light } = finish,
    count = kept.length,
    under = k => k < count && made.at[kept[k] * 3 + 1] < below,
    turned = [];
  for (let t = 0; t < corners.length; t += 3) {
    const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]];
    if (under(a) && under(b) && under(c)) turned.push(a, c, b);
  }
  if (!turned.length) return;
  putOn(
    into,
    { at: made.at.map((v, k) => v - made.normal[k] * IN), normal: made.normal.map(v => -v) },
    build,
    { ...finish, corners: turned, rims: [], follows: follows.slice(0, count), light: light.map(v => v * LIGHT), lines: null },
    { colour, tag: garmentTag(0.2, KIND[kind]), thick: 0 },
  );
}
