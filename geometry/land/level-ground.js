/**
 * Where the ground of a sheet lies level enough to hold what only dries or stands on the flat: a pan's crust, a flood's silt, a pond.
 *
 * ```js
 * import { levelGround } from 'roamwright/geometry/land/level-ground.js';
 *
 * const sheet = { heights: new Float32Array(33 * 33), stride: 33, spacing: 6 },
 *   level = levelGround(sheet, { left: 8, top: 8, width: 10, height: 10 });
 * level[0]; // 1: nothing near that point stands over it
 * ```
 *
 * @level part
 * @need a crust, silt or a pond that keeps out of the ravines cut through its ground
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

/**
 * Compares each point of a window of a sheet with the highest ground round it.
 * @param {{ heights: ArrayLike<number>, stride: number, spacing: number }} sheet - The land's sheet; the window lies `reach` metres within it.
 * @param {{ left: number, top: number, width: number, height: number }} window - The window in points of the sheet.
 * @param {object} [options]
 * @param {number} [options.reach=24] - Metres round a point its ground is compared with: past a ravine's walls.
 * @param {[number, number]} [options.below=[4, 1.5]] - Metres under that highest ground from which a point is no level ground, and to which it is.
 * @returns {Float32Array} How far each point of the window, row by row, is level ground, 0 to 1.
 */
export function levelGround({ heights, stride, spacing }, { left, top, width, height }, { reach = 24, below = [4, 1.5] } = {}) {
  const ring = Math.max(1, Math.round(reach / spacing)),
    level = new Float32Array(width * height);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const k = (top + j) * stride + left + i;
      let high = -Infinity;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) if (a || b) high = Math.max(high, heights[k + b * ring * stride + a * ring]);
      level[j * width + i] = sstep(-below[0], -below[1], heights[k] - high);
    }
  return level;
}
