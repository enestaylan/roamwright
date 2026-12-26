/**
 * The tones of a land's open country laid over its sheet's own: lush and parched by the lie of the land and its soil, and the shaded floor
 * of its woods (`open-country.js` says where each lies). What must keep its own colour (trodden, tilled, sandy, white, a face of rock)
 * is the caller's to say. Plain arithmetic, for a worker as for the page.
 *
 * ```js
 * import { colourOpenCountry } from 'roamwright/geometry/land/open-country-colour.js';
 *
 * const colors = new Uint8Array(9 * 3).fill(120),
 *   sheet = { heights: new Float32Array(9), colors, stride: 3, spacing: 4, x0: 0, z0: 0 },
 *   tones = { lush: [72, 94, 48], dry: [146, 134, 86], floor: [46, 60, 40], strength: 0.6 };
 * colourOpenCountry({ sheet, tones, at: (x, z, out) => Object.assign(out, { wood: 0, lush: 1 }), own: () => 1 }); // a meadow, lush all over
 * ```
 * @level place
 * @need the lush, the parched and the shaded reaches of open country in the ground's own colours
 * @module
 */

/**
 * How steep the ground of a sheet is at one of its points.
 * @param {{ heights: ArrayLike<number>, stride: number, spacing: number }} sheet - The heights, points to a row and metres between them.
 * @param {number} k - The point.
 * @returns {number} Its slope, rise per metre.
 */
export function sheetSlope({ heights, stride, spacing }, k) {
  const i = k % stride,
    row = k - i,
    last = heights.length - stride,
    x = heights[k + (i < stride - 1 ? 1 : 0)] - heights[k - (i > 0 ? 1 : 0)],
    z = heights[k + (row < last ? stride : 0)] - heights[k - (row > 0 ? stride : 0)];
  return Math.hypot(x, z) / (2 * spacing);
}

/**
 * Lays the tones over a sheet's colours, in place.
 * @param {object} options
 * @param {{ heights: ArrayLike<number>, colors: Uint8Array, stride: number, spacing: number, x0: number, z0: number }} options.sheet - The
 *   land's sheet: `colors` has three bytes to a point.
 * @param {{ lush: number[], dry: number[], floor: number[], strength: number }} options.tones - The ground's tones where it lies lush and
 *   parched and under its woods, in the measure of `colors`, and how far the first two take the place of its own, 0 to 1.
 * @param {(x: number, z: number, out: { wood: number, lush: number }) => object} options.at - The country's reader (`createOpenCountry`).
 * @param {(k: number, x: number, z: number) => number} options.own - How far the country may colour point `k`, 0 to 1.
 * @param {(x: number, z: number) => number} [options.soil] - What the soil adds to how lush the ground lies, below 0 parched.
 * @param {(k: number) => number} [options.bare] - How far the ground at point `k` takes the lush and the parched tones, 0 to 1 (a shore's
 *   sand none); its woods' floor lies there all the same.
 * @param {number} [options.shade] - How far a wood's floor takes the place of the ground under it.
 */
export function colourOpenCountry({ sheet, tones: { lush, dry, floor, strength }, at, own, soil = () => 0, bare = () => 1, shade = 0.86 }) {
  const { heights, colors, stride, spacing, x0, z0 } = sheet,
    here = { wood: 0, lush: 0 };
  for (let k = 0; k < heights.length; k++) {
    const i = k % stride,
      x = x0 + i * spacing,
      z = z0 + ((k - i) / stride) * spacing,
      grows = own(k, x, z);
    if (grows <= 0) continue;
    at(x, z, here);
    const lie = here.lush + soil(x, z),
      towards = lie > 0 ? lush : dry,
      turned = Math.min(1, Math.abs(lie)) * strength * grows * bare(k),
      wood = here.wood * grows;
    for (let c = 0; c < 3; c++) {
      const ground = colors[k * 3 + c] + (towards[c] - colors[k * 3 + c]) * turned;
      colors[k * 3 + c] = ground + (floor[c] - ground) * wood * shade;
    }
  }
}
