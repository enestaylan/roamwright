/**
 * The colours of a plain of fields seen from a height or from afar, where no crop stands on the ground: plots green or ripe, each its own, with the furrows
 * faintly across them.
 *
 * ```js
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { fieldPatchwork } from 'roamwright/geometry/land/field-patchwork.js';
 *
 * const { fbm } = createNoise(7);
 * const tint = fieldPatchwork({ fbm, plot: [43, 72], green: [65, 99, 48], ripe: [197, 153, 87] });
 * tint(120, -40); // [red, green, blue], 0 to 255
 * ```
 *
 * @level part
 * @need far fields, some green and some ripe, as the colours of a plain
 * @module
 */

/**
 * @param {object} options
 * @param {(x: number, z: number, octaves: number, seed: number) => number} options.fbm The world's noise, 0 to 1.
 * @param {[number, number]} [options.plot=[43, 72]] How wide and deep a plot is, metres.
 * @param {number} [options.skew=0] How far the plots lie askew to the north, as the slope of their edges.
 * @param {[number, number]} [options.from=[0, 0]] Where the corner of one plot is.
 * @param {number[]} [options.green=[65, 99, 48]] The greenest plot's colour, 0 to 255.
 * @param {number[]} [options.ripe=[197, 153, 87]] The ripest one's.
 * @param {[number, number]} [options.furrows=[8, 0.3]] How much lighter and darker the furrows are, and how many radians of a wave a metre.
 * @param {number} [options.seed=1]
 * @returns {(x: number, z: number) => [number, number, number]}
 */
export function fieldPatchwork({
  fbm,
  plot: [wide, deep] = [43, 72],
  skew = 0,
  from: [x0, z0] = [0, 0],
  green = [65, 99, 48],
  ripe = [197, 153, 87],
  furrows: [light, fine] = [8, 0.3],
  seed = 1,
}) {
  return (x, z) => {
    const u = x - x0 + skew * z,
      v = z - z0 - skew * x,
      share = fbm(Math.floor(u / wide), Math.floor(v / deep), 2, seed),
      furrow = light * Math.cos(u * fine);
    return [0, 1, 2].map(i => green[i] + (ripe[i] - green[i]) * share + furrow);
  };
}
