/**
 * A land's shape finer than its baked heights: what the eye finds on wild ground underfoot. Sheep-track steps along the
 * contours of a slope, shallow runnels down it, tussocky hummocks on the flat, and stones half sunk in the turf, more of
 * them where the slope is steep. A land adds it to its baked heights wherever the ground is read, so whatever stands on
 * the ground stands on it, and draws it with its finest mesh near the viewer. It is weighed by a mask of how wild each
 * cell is (`land-wildness.js`), so what is built and laid out keeps its level.
 *
 * Plain arithmetic over seeded noise, the same on a page and in a worker; nothing here allocates.
 *
 * ```js
 * const relief = createNearRelief({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
 * ```
 *
 * @level matter
 * @need sheep tracks, tussocks and half-sunk stones on wild ground underfoot
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { bilinearBlend, gridCell } from './grid-sample.js';

/** The shape of the relief, in metres unless said. */
export const NEAR_RELIEF_SHAPE = {
  /**
   * Sheep tracks: metres of height from one to the next, the share of each riser flattened into a bench, and the slopes
   * (rise over run) on which they come in.
   */
  step: { rise: 0.7, keep: 0.6, slope: [0.1, 0.35] },
  /** Runnels: metres between them, metres deep, and the slopes they come in on. */
  runnel: { across: 4.3, depth: 0.24, slope: [0.1, 0.35] },
  /** Tussocks and hummocks: metres across, fine and broad, and metres from lowest to highest. */
  hummock: { fine: 2.6, broad: 6.5, height: 0.38 },
  /**
   * Stones: metres to a cell that may hold one, the share of cells that do on the flat and on a steep slope, their
   * radius and how far they stand out.
   */
  stone: { cell: 3, flat: 0.05, steep: 0.22, radius: [0.45, 0.95], height: [0.16, 0.36] },
};

/**
 * Make a land's near relief.
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {(i: number, j: number, channel: number) => number} options.hash2 - Seeded hash of two integers, 0 to 1.
 * @param {Partial<typeof NEAR_RELIEF_SHAPE>} [options.shape] - Changes to {@link NEAR_RELIEF_SHAPE}.
 * @returns {(grid: import('./grid-sample.js').GridFrame, mask: Uint8Array, normals: Float32Array, x: number, z: number, height: number) => number}
 * The relief at a place over ground of baked height `height`, in metres. `mask` holds how much relief each grid point has
 * (0 to 255) and `normals` three numbers to a point; nought where the ground is not wild or the mask is empty.
 */
export function createNearRelief({ vnoise, hash2, shape = {} }) {
  const { step: STEP, runnel: RUNNEL, hummock: HUMMOCK, stone: STONE } = { ...NEAR_RELIEF_SHAPE, ...shape },
    cell = { i: 0, j: 0, a: 0, b: 0, k: 0 }; // the cell of the place last asked about

  function reliefAt(grid, mask, normals, x, z, height) {
    if (!mask.length) return 0;
    const { a: tx, b: tz, k } = gridCell(grid, x, z, 0.0001, cell),
      stride = grid.stride,
      a = mask[k],
      b = mask[k + 1],
      c = mask[k + stride],
      d = mask[k + stride + 1];
    if (a + b + c + d === 0) return 0;
    const wild = bilinearBlend(a, b, c, d, tx, tz) / 255;
    // the slope, rise over run, from the normals round the point
    const ny =
        normals[k * 3 + 1] * (1 - tx) * (1 - tz) +
        normals[(k + 1) * 3 + 1] * tx * (1 - tz) +
        normals[(k + stride) * 3 + 1] * (1 - tx) * tz +
        normals[(k + stride + 1) * 3 + 1] * tx * tz,
      slope = Math.sqrt(Math.max(1 - ny * ny, 0)) / Math.max(ny, 0.2),
      flat = 1 - sstep(0.08, 0.3, slope);
    return wild * (steps(x, z, height, slope) + runnels(x, z, slope) + hummocks(x, z, flat) + stone(x, z, slope));
  }
  // Benches along the contours of a slope, coming and going along it: the staircase's offset from the slope, about its mean.
  function steps(x, z, h, slope) {
    const on = sstep(STEP.slope[0], STEP.slope[1], slope) * sstep(0.35, 0.6, vnoise(x / 17, z / 13, 392));
    if (on <= 0) return 0;
    const t = h / STEP.rise + 0.6 * vnoise(x / 11, z / 11, 391),
      f = t - Math.floor(t);
    return (sstep(0.62, 0.95, f) - f + 0.285) * STEP.rise * STEP.keep * on;
  }
  // Narrow runnels the rain has cut, meandering a little.
  function runnels(x, z, slope) {
    const on = sstep(RUNNEL.slope[0], RUNNEL.slope[1], slope);
    if (on <= 0) return 0;
    const r = vnoise(x / RUNNEL.across + 1.6 * vnoise(x / 13, z / 13, 393), z / RUNNEL.across, 394);
    return -sstep(0.8, 1, 1 - Math.abs(2 * r - 1)) * RUNNEL.depth * on;
  }
  function hummocks(x, z, flat) {
    return (
      ((vnoise(x / HUMMOCK.fine, z / HUMMOCK.fine, 395) - 0.5) * 0.55 + (vnoise(x / HUMMOCK.broad, z / HUMMOCK.broad, 396) - 0.5) * 0.45) *
      HUMMOCK.height *
      (0.45 + 0.55 * flat)
    );
  }
  // A stone half sunk in the ground: a cell of STONE.cell metres holds one or none, standing well inside it.
  function stone(x, z, slope) {
    const ci = Math.floor(x / STONE.cell),
      cj = Math.floor(z / STONE.cell);
    if (hash2(ci, cj, 397) > STONE.flat + (STONE.steep - STONE.flat) * sstep(0.2, 0.7, slope)) return 0;
    const cx = (ci + 0.35 + 0.3 * hash2(ci, cj, 398)) * STONE.cell,
      cz = (cj + 0.35 + 0.3 * hash2(ci, cj, 399)) * STONE.cell,
      r = STONE.radius[0] + (STONE.radius[1] - STONE.radius[0]) * hash2(ci, cj, 400),
      d2 = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r);
    return d2 < 1 ? (STONE.height[0] + (STONE.height[1] - STONE.height[0]) * hash2(ci, cj, 401)) * Math.sqrt(1 - d2) : 0;
  }

  return reliefAt;
}
