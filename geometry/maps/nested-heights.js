/**
 * The height of a wide land from several grids of measured heights, fine in the middle and coarser round it: at the edge of each it goes over, unseen, into the next.
 *
 * ```js
 * const square = (side, step) => ({ columns: side, rows: side, x0: (-step * (side - 1)) / 2, z0: (-step * (side - 1)) / 2, spacing: step, values: new Float32Array(side * side) });
 * const { heightAt } = nestedHeights([square(21, 50), square(41, 400)]);
 * heightAt(5200, -300);
 * ```
 *
 * @level place
 * @need the hills and valleys round a real place, out to the horizon, from few numbers
 * @module
 */
import { createRasterGround } from './map-heights.js';
import { createNoise } from '../../math/numbers/noise.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';

const EDGE = 3; // squares of a grid from its edge inward over which the coarser one takes over

/**
 * @param {import('./map-heights.js').HeightRaster[]} grids The finest first, each wider than the one before.
 * @param {object} [o]
 * @param {number} [o.relief=0.35] How much of the gullies and knolls is made up that no such grid holds, as rough as the ground about is; 0 leaves it smooth.
 * @param {number} [o.seed=0] Other gullies.
 * @returns {{ heightAt: (x: number, z: number) => number, reach: number }} Metres; past the last grid the land goes on as at its edge. `reach` is how far that lies from the origin.
 */
export function nestedHeights(grids, { relief = 0.35, seed = 0 } = {}) {
  const noise = createNoise(seed),
    all = grids.map(grid => {
      const step = Array.isArray(grid.spacing) ? grid.spacing : [grid.spacing, grid.spacing],
        x1 = grid.x0 + (grid.columns - 1) * step[0],
        z1 = grid.z0 + (grid.rows - 1) * step[1];
      return { ...createRasterGround(grid, { noise, seed, shape: { relief } }), x0: grid.x0, z0: grid.z0, x1, z1, edge: EDGE * step[0] };
    }),
    last = all.at(-1);
  function heightAt(x, z) {
    let height = 0,
      left = 1;
    for (let i = 0; i < all.length - 1 && left > 0; i++) {
      const { x0, z0, x1, z1, edge } = all[i],
        share = sstep(0, edge, Math.min(x - x0, x1 - x, z - z0, z1 - z));
      if (share <= 0) continue;
      height += left * share * all[i].heightAt(x, z);
      left *= 1 - share;
    }
    return left > 0 ? height + left * last.heightAt(clamp(x, last.x0, last.x1), clamp(z, last.z0, last.z1)) : height;
  }
  return { heightAt, reach: Math.min(-last.x0, -last.z0, last.x1, last.z1) };
}
