/**
 * Colour sums shared by the workers and the page: screen colours to linear ones, dimming, and the tone curve of the renderer.
 *
 * ```js
 * const red = linearOfScreen(0.69); // a part of a screen's colour as light
 * const shade = dim([red, 0.36, 0.25], 0.7);
 * ```
 *
 * @level matter
 * @need a colour as I see it on the screen in the numbers a shader or a vertex takes
 * @module
 */

import { clamp } from './scalar.js';

/**
 * A colour made darker or lighter, its hue kept: every part times `scale`.
 *
 * @param {number[]} color Linear `[r, g, b]`.
 * @param {number} scale 1 leaves it, 0 is black.
 * @returns {number[]} A new colour; make none of these in a frame.
 */
const dim = (color, scale) => [color[0] * scale, color[1] * scale, color[2] * scale];

/** The linear value, 0 to 1, of each of the 256 steps of an sRGB byte: `SRGB2LIN[byte]` in place of a power for every colour read. */
const SRGB2LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const channel = i / 255;
  SRGB2LIN[i] = channel < 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}
/**
 * Three.js ACES filmic fit (see licenses/three.txt and licenses/baking-lab.txt). Mutates a linear RGB color so fog applied after tone
 * mapping can match the sky.
 *
 * @param {{ r: number, g: number, b: number }} color Linear colour, changed in place.
 * @param {number} exposure The renderer's exposure (`toneMappingExposure`).
 * @returns {{ r: number, g: number, b: number }} The same colour, each part from 0 to 1, still linear.
 */
function acesToColor(color, exposure) {
  const red = (color.r * exposure) / 0.6,
    green = (color.g * exposure) / 0.6,
    blue = (color.b * exposure) / 0.6;
  let r2 = 0.59719 * red + 0.35458 * green + 0.04823 * blue,
    g2 = 0.076 * red + 0.90834 * green + 0.01566 * blue,
    b2 = 0.0284 * red + 0.13383 * green + 0.83777 * blue;
  const f = v => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  r2 = f(r2);
  g2 = f(g2);
  b2 = f(b2);
  color.r = clamp(1.60475 * r2 - 0.53108 * g2 - 0.07367 * b2, 0, 1);
  color.g = clamp(-0.10208 * r2 + 1.10813 * g2 - 0.00605 * b2, 0, 1);
  color.b = clamp(-0.00327 * r2 - 0.07276 * g2 + 1.07602 * b2, 0, 1);
  return color;
}

/**
 * One part of a screen colour (sRGB) as light: what `SRGB2LIN` holds for each byte, worked out for any value.
 *
 * @param {number} part Red, green or blue on the screen, 0 to 1.
 * @returns {number} Linear, 0 to 1.
 */
const linearOfScreen = part => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);

/**
 * How bright a linear colour looks (Rec. 709).
 *
 * @param {{ r: number, g: number, b: number }} color A linear colour, as Three holds one.
 * @returns {number} How bright it looks, 1 for white.
 */
const luminanceOf = color => 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;

export { acesToColor, dim, linearOfScreen, luminanceOf, SRGB2LIN };
