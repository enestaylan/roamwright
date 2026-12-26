/**
 * A travois: two shafts with leather webbing laced between them and a bar lashed across at either end, slings at its head for those who draw it; and the
 * straps that hold somebody on it, by themselves, for they may be cut or snap. Both are laid against the back of whoever lies on it: heels at the origin,
 * head up y, face to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { buildTravois, buildTravoisStraps } from 'roamwright/geometry/props/travois.js';
 *
 * const frame = new GeometryBuilder();
 * buildTravois(frame, { shaft: 0x6a5438 });
 * const straps = new GeometryBuilder();
 * buildTravoisStraps(straps); // hidden when he breaks them
 * ```
 *
 * @level part
 * @need a travois, a drag sledge of poles for a wounded or a sleeping person
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { C, stick } from '../builder/primitives.js';

/** Its measures, metres, for somebody of 1.8 m: its shafts from tail to head, how far each stands from the middle there, how far it lies under him. */
export const TRAVOIS = Object.freeze({
  ...{ tail: -0.75, head: 2.55, under: -0.17, spreadTail: 0.27, spreadHead: 0.5, shaftThick: 0.028 },
  bars: Object.freeze([-0.12, 1.96]),
  webbing: 1.9, // from his heels up
  straps: Object.freeze([0.56, 1.22]),
  strapOver: 0.15, // how far before the frame's middle they pass over him
  shaft: 0x6a5438,
  bar: 0x5e4a32,
  leather: Object.freeze([0x4a3020, 0x56382a]),
  thong: 0x3e281a,
});

/**
 * The two shafts, their bars, the leather laced between them and the slings, without the straps.
 * @param {{ box: Function, add: Function }} builder
 * @param {Partial<typeof TRAVOIS>} [told]
 */
export function buildTravois(builder, told = {}) {
  const { tail, head, under, spreadTail, spreadHead, shaftThick, bars, webbing, shaft, bar, leather, thong } = { ...TRAVOIS, ...told },
    shaftX = y => lerp(spreadTail, spreadHead, (y - tail) / (head - tail));
  for (const side of [-1, 1]) {
    stick(builder, [side * spreadTail, tail, under], [side * spreadHead, head, under], shaftThick, C(shaft));
    // the sling at the head end, a leather loop up over the bearer's shoulder
    builder.box(side * spreadHead, head + 0.12, under + 0.06, 0.06, 0.26, 0.016, C(leather[0]), 0, -0.5);
  }
  for (const y of bars) stick(builder, [-shaftX(y) - 0.04, y, under], [shaftX(y) + 0.04, y, under], 0.022, C(bar));
  // the webbing: leather straps across between the shafts, and two thongs laced along them
  for (let y = 0, i = 0; y < webbing; y += 0.15, i++)
    builder.box(0, y, under + 0.02, shaftX(y) * 2 + 0.04, 0.07, 0.012, C(leather[i % leather.length]));
  for (const x of [-0.13, 0.13]) builder.box(x, 0.93, under + 0.03, 0.03, webbing, 0.01, C(thong));
}

/**
 * The straps over whoever lies on it.
 * @param {{ box: Function }} builder
 * @param {Partial<typeof TRAVOIS>} [told] As the travois was told.
 */
export function buildTravoisStraps(builder, told = {}) {
  const { under, straps, strapOver, leather } = { ...TRAVOIS, ...told },
    color = C(leather.at(-1));
  for (const y of straps) {
    builder.box(0, y, strapOver, 0.64, 0.07, 0.014, color);
    for (const side of [-1, 1]) builder.box(side * 0.32, y, (strapOver + under) / 2, 0.014, 0.07, strapOver - under, color);
  }
}
