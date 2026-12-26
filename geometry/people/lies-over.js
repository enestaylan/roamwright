/**
 * What is laid on a garment once that is made, a collar or a hood, holds off whatever is worn over it: a strap runs over it and not through.
 *
 * @level part
 * @module
 */
import { armShare } from './body-build.js';

const CLEAR = 0.006, // metres that what is worn next stays off it
  BESIDE = 0.016; // metres to the side of a point of what lies there within which the body is under it

/**
 * Has what is worn from now on lie over some points.
 *
 * @param {object} wearer garment-sew.js's: how far off its skin the next garment goes (`body.off`) is raised.
 * @param {Float64Array} wearer.at Its points, three numbers each, metres.
 * @param {Float64Array} wearer.normal Which way each faces.
 * @param {{ at: Float64Array }} wearer.net The sculpted body it was made from.
 * @param {number[][]} points Where the thing lies.
 * @param {number} fem 0 for a man's body, 1 for a woman's.
 */
export function liesOver({ at, normal, body: { off }, net }, points, fem) {
  const [low, high] = [Math.min, Math.max].map(most => most(...points.map(p => p[1])));
  for (let i = 0; i < off.length; i++) {
    const q = i * 3;
    if (at[q + 1] < low - 0.05 || at[q + 1] > high + 0.05 || armShare(net.at[q], net.at[q + 1], fem) > 0.6) continue;
    for (const p of points) {
      const [x, y, z] = [p[0] - at[q], p[1] - at[q + 1], p[2] - at[q + 2]],
        out = x * normal[q] + y * normal[q + 1] + z * normal[q + 2];
      if (out + CLEAR > off[i] && out < 0.08 && x * x + y * y + z * z - out * out < BESIDE ** 2) off[i] = out + CLEAR;
    }
  }
}
