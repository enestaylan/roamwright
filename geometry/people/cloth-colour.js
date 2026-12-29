/**
 * Keeps cloth from passing for bare skin: from across a street, a tunic of its wearer's own colour is a naked body. Such a
 * colour is made darker or lighter, whichever is less, and stays the colour it is called by.
 *
 * ```js
 * const colour = apartFromSkin(0xc79a7a, 0xc08d6e); // darker or lighter, the same hue
 * ```
 *
 * @level matter
 * @need a tunic that does not look like bare skin from across the street
 * @module
 */
import { distance } from '../../math/numbers/vectors.js';

/** How far cloth lies from its wearer's skin at least, of the 441 steps between black and white. */
const APART = 30; // how far cloth lies from its wearer's skin at least, of the 441 between black and white

const parts = hex => [hex >> 16, (hex >> 8) & 255, hex & 255];

/**
 * @param {number} cloth - Its colour (sRGB hex).
 * @param {number} skin - Its wearer's.
 * @returns {number} The cloth's colour, clear of the skin's.
 */
function apartFromSkin(cloth, skin) {
  const [own, beside] = [parts(cloth), parts(skin)];
  if (distance(own, beside) >= APART) return cloth;
  // by equal steps of light either way, the darker first
  const most = Math.max(...own, 1);
  for (let light = 2; light <= 255; light += 2)
    for (const k of [1 - light / most, 1 + light / most]) {
      if (k < 0 || k * most > 255) continue;
      const shade = own.map(v => Math.round(v * k));
      if (distance(shade, beside) >= APART) return (shade[0] << 16) | (shade[1] << 8) | shade[2];
    }
  return cloth;
}

export { APART, apartFromSkin };
