/**
 * Lines drawn into a map of heights along curves: the creases a face and a hand are given by their use (skin-textures.js, hand-chart.js).
 * Plain arrays.
 *
 * @level matter
 * @module
 */
import { clamp, sstep } from '../numbers/scalar.js';

/**
 * @typedef {object} HeightMap
 * @property {Float32Array} height - Row by row, millimetres.
 * @property {number} across - Texels to a row.
 * @property {number} up - Rows.
 * @property {number} left - The place of the first texel, and `low` of the first row.
 * @property {number} low
 * @property {number} step - Millimetres from texel to texel, and `rise` from row to row.
 * @property {number} rise
 * @property {number} [reach] - How many times its breadth a line is drawn to either side; 2 by default.
 */

// A coordinate of the curve through four points, between the middle two.
function between([a, b, c, d], q, t) {
  const cubic = (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t;
  return 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + cubic);
}

/**
 * Sinks a line into a map: stamped along a curve through its points, every third of a texel.
 *
 * @param {HeightMap} map Changed: a texel keeps the deepest line over it.
 * @param {object} line
 * @param {number[][]} line.points The places it runs through.
 * @param {number} line.wide How wide it is, millimetres.
 * @param {number} line.deep How deep; less than 0 for a cord that stands out.
 * @param {number} line.broken How uneven it is along its length, 0 to 1.
 * @param {boolean} [line.whole] Whether it begins and ends at its full depth.
 * @param {(x: number, y: number) => number} wander A slow noise over the places, 0 to 1.
 * @param {(x: number, y: number) => boolean} [open] Whether it begins at its full depth, from its first point.
 */
function sinkLine(
  { height, across, up, left, low, step, rise, reach: widths = 2 },
  { points, wide, deep, broken, whole },
  wander,
  open = () => false,
) {
  const reach = Math.ceil((wide * widths) / step),
    raised = deep < 0,
    begins = whole || open(...points[0]) ? 1 : 0;
  let far = 0,
    gone = 0;
  for (let k = 1; k < points.length; k++) far += Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]);
  for (let k = 1; k < points.length; k++) {
    const point = i => points[clamp(i, 0, points.length - 1)],
      ends = [point(k - 2), point(k - 1), point(k), point(k + 1)],
      long = Math.hypot(ends[2][0] - ends[1][0], ends[2][1] - ends[1][1]),
      stamps = Math.ceil((long * 3) / step);
    for (let s = 0; s < stamps; s++) {
      const t = s / stamps,
        at = [between(ends, 0, t), between(ends, 1, t)],
        share = (gone + long * t) / far,
        tone = 1 - broken + broken * 2 * wander(at[0], at[1]),
        full = deep * tone * sstep(0, 0.16, share + begins) * (whole ? 1 : sstep(1, 0.8, share)),
        ci = (at[0] - left) / step,
        cj = (at[1] - low) / rise;
      for (let j = Math.floor(cj - reach); j <= cj + reach; j++)
        for (let i = Math.floor(ci - reach); i <= ci + reach; i++) {
          if (i < 0 || j < 0 || i >= across || j >= up) continue;
          const r = Math.hypot((i - ci) * step, (j - cj) * rise) / wide,
            h = -full * Math.exp(-r * r * 3.2),
            o = j * across + i;
          if (raised ? h > height[o] : h < height[o]) height[o] = h;
        }
    }
    gone += long;
  }
}

export { sinkLine };
