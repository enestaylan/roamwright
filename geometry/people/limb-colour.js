/**
 * The colours of a hand's and a foot's skin: redder where blood shows, paler where they grasp and tread, and their nails.
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

const NAIL = { colour: [0.6, 0.34, 0.29], share: 0.45 }; // what a nail's colour leans to (linear), and how far

/**
 * The colour of a hand's skin at a place: redder where blood shows, paler and warmer in the palm, which on a dark skin is much the lighter.
 * @param {number[]} skin - Its owner's.
 * @param {number} flush - hand-form.js, `flush`.
 * @param {number} facing - How far it faces the palm's way as sculpted, -1 to 1.
 * @param {number} v - How high it is in the arm's frame: above the wrist it is the arm's own colour.
 * @param {number[]} out
 * @returns {number[]} `out`.
 */
function handColour(skin, flush, facing, v, out) {
  const hand = sstep(-0.62, -0.665, v),
    red = flush * hand,
    palm = sstep(-0.25, 0.6, facing) * hand,
    deep = sstep(0.2, 0.05, skin[1]),
    light = 1 + palm * lerp(0.07, 0.75, deep) - 0.07 * red * (1 - palm);
  out[0] = Math.min(1, skin[0] * light * (1 + 0.07 * red));
  out[1] = Math.min(1, skin[1] * light * (1 - 0.2 * red));
  out[2] = Math.min(1, skin[2] * light * (1 - 0.17 * red - 0.04 * palm));
  return out;
}

/**
 * What a nail looks like that is drawn as a small plate: its bed's pink through it, on a dark skin much deeper.
 * @param {number[]} skin - Its owner's, linear.
 * @returns {number[]} Linear.
 */
const nailColour = skin => skin.map((v, k) => lerp(v, NAIL.colour[k] * lerp(0.55, 1, sstep(0.03, 0.3, skin[1])), NAIL.share));

export { handColour, nailColour };
