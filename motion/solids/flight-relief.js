/**
 * The highest ground within a reach of any point of a land's height grid, as a coarse field of maxima. A flyable space hands it
 * to the flyer as `flight.relief` (`resolveFlightCeiling` in `motion/solids/spaces.js`), so down in a gorge the flight ceiling clears the gorge's walls
 * and the place can be seen whole, while over open country far from high ground the ceiling stays where it was. Pure and
 * worker-safe: plain arithmetic over typed arrays.
 *
 * ```js
 * const heights = Float32Array.from({ length: 21 * 21 }, (_, i) => (i % 21 > 14 ? 90 : 0));
 * const relief = createReliefField({ heights, stride: 21, x0: -500, z0: -500, spacing: 50, reach: 200 });
 * const highest = relief(100, 0); // within 200 m of there
 * ```
 *
 * @level matter
 * @need a flying visitor who rises in time before a cliff
 * @module
 */

/** Metres a cell of the field spans unless the caller says. */
export const RELIEF_CELL = 128;

/**
 * Builds the field from a square, row-major height grid.
 *
 * Each cell first takes the highest point of the grid inside it, then the highest of the cells within `reach` of it (one cell
 * more, so a wall standing at the edge of a cell still counts). Reading it between cell middles blends the four cells round the
 * point, so a flyer's ceiling rises and falls smoothly as it crosses them. Points beyond the grid read its nearest edge cells.
 * @param {object} options
 * @param {ArrayLike<number>} options.heights The grid's heights in metres, `stride` points a row, rows along z.
 * @param {number} options.stride Points along each side of the grid.
 * @param {number} options.x0 World x of the grid's first column.
 * @param {number} options.z0 World z of the grid's first row.
 * @param {number} options.spacing Metres between neighbouring points.
 * @param {number} options.reach Metres round a point within which its highest ground is found.
 * @param {number} [options.cell] Metres a cell of the field spans ({@link RELIEF_CELL}): finer follows walls more closely.
 * @returns {(x: number, z: number) => number} The highest ground within about `reach` of (x, z), in metres.
 */
export function createReliefField({ heights, stride, x0, z0, spacing, reach, cell = RELIEF_CELL }) {
  const span = (stride - 1) * spacing,
    cells = Math.max(1, Math.ceil(span / cell)),
    side = span / cells, // each cell's side in metres, so whole cells cover the grid exactly
    peaks = new Float32Array(cells * cells).fill(-Infinity);
  for (let j = 0; j < stride; j++) {
    const row = Math.min(cells - 1, Math.floor((j * spacing) / side)) * cells;
    for (let i = 0; i < stride; i++) {
      const k = row + Math.min(cells - 1, Math.floor((i * spacing) / side)),
        h = heights[j * stride + i];
      if (h > peaks[k]) peaks[k] = h;
    }
  }
  const out = Math.ceil(reach / side) + 1, // cells out from a cell's own that its reach can touch
    near = (reach / side + 1) ** 2, // squared cell distance within which a cell's peak counts
    field = new Float32Array(cells * cells);
  for (let row = 0; row < cells; row++)
    for (let column = 0; column < cells; column++) {
      let best = -Infinity;
      for (let dj = -out; dj <= out; dj++) {
        const j = row + dj;
        if (j < 0 || j >= cells) continue;
        for (let di = -out; di <= out; di++) {
          const i = column + di;
          if (i < 0 || i >= cells || di * di + dj * dj > near) continue;
          const h = peaks[j * cells + i];
          if (h > best) best = h;
        }
      }
      field[row * cells + column] = best;
    }
  if (cells === 1) return () => field[0];
  const last = cells - 1;
  return (x, z) => {
    const u = Math.min(last, Math.max(0, (x - x0) / side - 0.5)),
      v = Math.min(last, Math.max(0, (z - z0) / side - 0.5)),
      i = Math.min(last - 1, Math.floor(u)),
      j = Math.min(last - 1, Math.floor(v)),
      fu = u - i,
      fv = v - j,
      k = j * cells + i,
      top = field[k] + (field[k + 1] - field[k]) * fu,
      bottom = field[k + cells] + (field[k + cells + 1] - field[k + cells]) * fu;
    return top + (bottom - top) * fv;
  };
}
