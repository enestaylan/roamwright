/**
 * The skirt of broken stone at the foot of a land's cliffs.
 *
 * ```js
 * const stride = 65,
 *   heights = Float32Array.from({ length: stride * stride }, (_, k) => (k % stride < 30 ? 60 : 0)),
 *   scree = screeApron({ heights, stride, spacing: 4, steep: 1.1 }); // how thickly it lies on each cell
 * ```
 *
 * @level matter
 * @need broken stone at the foot of a cliff
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

/**
 * Where the stone that falls from a land's cliffs comes to rest: from every steep cell it runs downhill from cell to cell and
 * thins with the way it has come, further where the ground falls and hardly at all where it lies flat, so a face stands in an
 * apron that reaches out in fans under its gullies. Pure arithmetic over a square grid of heights; the caller breaks its edge
 * up with noise and colours it.
 *
 * @param {object} options
 * @param {ArrayLike<number>} options.heights - The ground's heights in metres, row by row.
 * @param {number} options.stride - Points to a row of the grid (it is square).
 * @param {number} options.spacing - Metres between two points.
 * @param {ArrayLike<number>} options.steep - How much of a cliff stands at each point, 0 to 1.
 * @param {number} [options.reach=46] - Metres the stone runs down a slope that falls one metre in two.
 * @param {number} [options.sweeps=2] - Passes there and back over the grid; more only matter where stone turns many corners.
 * @returns {Float32Array} For each point 1 at the face down to 0 where no stone reaches.
 */
export function screeApron({ heights, stride, spacing, steep, reach = 46, sweeps = 2 }) {
  const apron = Float32Array.from(steep, share => clamp(share, 0, 1)),
    last = stride - 1;
  // The stone that comes to point k from its neighbour (di, dj), which must lie above it.
  function comeFrom(k, i, j, di, dj) {
    const a = i + di,
      b = j + dj;
    if (a < 0 || b < 0 || a > last || b > last) return;
    const from = b * stride + a,
      fall = heights[from] - heights[k];
    if (fall <= 0 || apron[from] <= apron[k]) return;
    const run = spacing * (di && dj ? Math.SQRT2 : 1),
      slope = fall / run,
      left = apron[from] - run / (reach * clamp(slope * 2, 0.25, 1.2));
    if (left > apron[k]) apron[k] = left;
  }
  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let j = 0; j <= last; j++)
      for (let i = 0; i <= last; i++) {
        const k = j * stride + i;
        comeFrom(k, i, j, -1, 0);
        comeFrom(k, i, j, -1, -1);
        comeFrom(k, i, j, 0, -1);
        comeFrom(k, i, j, 1, -1);
      }
    for (let j = last; j >= 0; j--)
      for (let i = last; i >= 0; i--) {
        const k = j * stride + i;
        comeFrom(k, i, j, 1, 0);
        comeFrom(k, i, j, 1, 1);
        comeFrom(k, i, j, 0, 1);
        comeFrom(k, i, j, -1, 1);
      }
  }
  return apron;
}
