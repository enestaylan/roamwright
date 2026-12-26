/**
 * The slopes of a map of heights as bytes, as the skin's images hold them (skin-textures.js, hand-chart.js).
 *
 * @level matter
 * @module
 */
import { clamp, toByte } from '../numbers/scalar.js';

/**
 * Writes the slopes of a map from its neighbours into the first two bytes of each texel.
 *
 * @param {Uint8Array} data Four bytes a texel; changed.
 * @param {Float32Array} height Millimetres, row by row.
 * @param {object} map
 * @param {number} map.nx Texels to a row.
 * @param {number} map.ny Rows.
 * @param {number} map.step Millimetres from texel to texel.
 * @param {number} map.most The steepest slope held.
 * @param {boolean} [map.wrap] Whether the map repeats.
 */
function slopes(data, height, { nx, ny, step, most, wrap = false }) {
  const at = (i, j) => (wrap ? height[((j + ny) % ny) * nx + ((i + nx) % nx)] : height[clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)]);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const o = (j * nx + i) * 4;
      data[o] = toByte(127.5 + (127.5 * (at(i + 1, j) - at(i - 1, j))) / (2 * step * most));
      data[o + 1] = toByte(127.5 + (127.5 * (at(i, j + 1) - at(i, j - 1))) / (2 * step * most));
    }
}

export { slopes };
