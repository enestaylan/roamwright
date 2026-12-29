/**
 * The colour of a person's skin at a place of the sculpted head (person-head.js up close, person-far.js from farther off): blood
 * near the surface at the cheeks, the nose, the ears and the lids, a paler brow, a cooler jaw, the red of the lips, what is drawn
 * on it and its old scars.
 *
 * ```js
 * const look = complexion({ skin: [0.52, 0.3, 0.2], lips: [0.45, 0.14, 0.12] }),
 *   colour = [0, 0, 0];
 * skinColour(40, -20, 80, look, colour); // at a cheek, millimetres
 * ```
 *
 * @level part
 * @need skin that is redder at the cheeks, the nose and the ears
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { LOWER_LIP, SEAM, UPPER_LIP } from './head-form.js';
import { along } from './head-mesh-folds.js';
import { scarAt } from './face-marks.js';

const MOUTH = SEAM[SEAM.length - 1][0],
  bell2 = (dx, dy, wx, wy) => Math.exp(-((dx / wx) ** 2) - (dy / wy) ** 2);

// What blood near the surface does to a skin's red, green and blue, where it is fullest: a flush, and not another skin.
const FLUSH = [0.04, -0.1, -0.1];

/** The colour of an open cut (linear). */
const RAW = [0.16, 0.014, 0.012];

/**
 * A look with everything its skin's colour needs filled in.
 * @param {import('./person-head.js').PersonLook} look
 * @returns {object}
 */
const complexion = look => ({
  warmth: clamp(look.skin[0] * 1.9, 0.25, 1),
  weather: 0,
  man: 1,
  tired: 0,
  scarred: look.raw ? RAW : look.skin.map((v, k) => Math.min(1, v * [1.3, 1.36, 1.4][k] + 0.035)),
  ...look,
});

/**
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {object} look - As complexion gives it.
 * @param {number[]} out
 * @returns {number} How much of the lips' red is in it.
 */
function skinColour(x, y, z, look, out) {
  const { skin, lips, warmth, weather, man, tired } = look,
    ax = Math.abs(x),
    front = sstep(20, 55, z),
    cheek = front * bell2(ax - 38, y + 27, 34, 25),
    nose = bell2(ax, y + 38, 17, 13) * sstep(84, 98, z),
    chin = 0.5 * front * bell2(ax, y + 100, 18, 12),
    lid = front * bell2(ax - 31, y - 1, 19, 11),
    under = front * bell2(ax - 28, y + 13, 14, 6),
    fore = front * sstep(18, 45, y),
    jaw = man * front * sstep(-44, -62, y) * sstep(-128, -112, y),
    // the nape, which the sun and a collar redden, and the throat under the chin, which neither reaches
    nape = sstep(-5, -60, z) * sstep(-62, -88, y) * sstep(-182, -140, y),
    throat = sstep(-25, 25, z) * sstep(-104, -118, y) * sstep(-182, -150, y),
    blood =
      warmth *
      (0.46 * cheek * (1 + 0.7 * weather) +
        0.62 * nose * (1 + 0.5 * weather) +
        chin * 0.6 +
        0.34 * lid +
        (0.5 + 0.4 * weather) * nape -
        0.18 * throat),
    sun = weather * sstep(-60, 40, y) * front;
  let red = 0;
  if (z > 60 && ax < MOUTH + 4 && y < -52 && y > -90) {
    const at = Math.min(ax, MOUTH),
      top = along(UPPER_LIP, at),
      low = along(LOWER_LIP, at);
    // it has no edge: over a few millimetres the skin passes into it, and into a man's less than into a woman's
    red = sstep(top + 1.5, top - 1.9, y) * sstep(low - 2.4, low + 1.9, y) * sstep(MOUTH + 1.5, MOUTH - 5, ax);
  }
  for (let k = 0; k < 3; k++) {
    let v = skin[k] * (1 + blood * FLUSH[k] + under * (0.35 + tired) * [-0.16, -0.24, -0.12][k]);
    v *= 1 + fore * 0.02 + jaw * [-0.07, -0.05, -0.02][k] - sun * [0.03, 0.08, 0.11][k];
    out[k] = lerp(v, lips[k], red * lerp(0.95, 0.7, man));
  }
  if (z > 0) marksOn(look, x, y, z, out);
  return red;
}

// What is drawn on a face, and the pale lines of old cuts across it: from farther off, by the points of its net. Up close the
// skin is coloured by an image of them (face-marks.js), and the look comes here without.
function marksOn({ paint, scars, scarred }, x, y, z, colour) {
  const drawn = paint ? paint.at(Math.abs(x), y, z) : 0;
  if (drawn > 0) for (let k = 0; k < 3; k++) colour[k] = lerp(colour[k], paint.colour[k], drawn);
  const there = scars ? scarAt(scars, x, y, 1.6) * sstep(20, 40, z) : 0;
  if (there > 0) for (let k = 0; k < 3; k++) colour[k] = lerp(colour[k], scarred[k], there);
}

export { RAW, complexion, skinColour };
