/**
 * Baking a land's ground on every core. A bake is rows of arithmetic over noise, each row worked out from the land's
 * layout alone: the rows are handed to a pool's workers a band at a time, whichever worker is free taking the next, and
 * each band is put in its place as it comes back (`grid-rows.js`). The numbers are the same to the last bit whoever
 * works them out, so where there are no workers, or one fails, the page bakes the rows itself, a few between two
 * frames. Whole-grid stages that follow the rows (rain's wear, horizon angles) go to one worker the same way, and the
 * finished grids are kept between visits (`grid-cache.js`).
 *
 * A world writes its lands' stages with these; its worker entries answer the jobs with `cutRows`.
 *
 * ```js
 * const bake = createLandBake({ pool, yieldFrame: () => new Promise(requestAnimationFrame) });
 * ```
 *
 * @level part
 * @need a land's ground baked on every core
 * @module
 */

import { bakeRowBands, fillRowBands } from './grid-rows.js';

/**
 * @typedef {object} LandBake
 * @property {(rows: number, bake: (startRow: number, endRow: number) => void) => Promise<void>} rowsOnPage - Bakes every row on
 * the page's own thread, `pageRows` between two frames.
 * @property {(job: string, input: object, rows: number, grids: ArrayLike<number>[], from?: number, to?: number) => Promise<boolean>} rowsOnPool -
 * Bakes rows [from, to) of `grids` on the pool: each band is asked for as job `job` with `{ ...input, j0, j1 }` and must come
 * back as `cutRows` of those grids. Resolves false, with the grids to be baked again, where there is no pool or a job was refused.
 * @property {(job: string, input: object, rows: number, grids: ArrayLike<number>[], bake: (startRow: number, endRow: number) => void) => Promise<void>} rows -
 * Every row on the pool, or on the page if the pool could not.
 * @property {(job: string, input: object) => void} tell - Tells every worker something the rows asked for next are worked out
 * from. A worker that fails shows in those rows.
 * @property {<T>(job: string, input: object, here: () => T) => Promise<T>} stage - A whole-grid stage on one worker, or `here()` on
 * the page where there is no pool or the job was refused.
 * @property {(name: string, arrays: () => ArrayLike<number>[], bake: () => Promise<void>) => Promise<boolean>} kept - Fills
 * `arrays()` from what an earlier visit kept under `name`, or bakes them and keeps them; resolves whether they were taken as kept.
 * @property {() => boolean} bakedUncached - True after `kept` ran an uncached `bake()` on this runner (lets callers give an extra breath
 * before raising sets while late worker/cache teardown settles).
 */

/**
 * Make the runner of a world's ground bakes.
 * @param {object} options
 * @param {{ pooled: () => boolean, run: (job: string, input: object) => Promise<any>, runOnEach: (job: string, input: object) => Promise<any> }} options.pool -
 * The world's worker pool (`createPool`).
 * @param {() => Promise<void>} options.yieldFrame - Resolves on the page's next frame.
 * @param {{ hasKept: (name: string) => boolean, takeKept: (name: string, arrays: ArrayLike<number>[]) => Promise<boolean>, keep: (name: string, arrays: ArrayLike<number>[]) => void }} [options.cache] -
 * Where finished grids are kept between visits (`createGridCache`); needed by `kept` only.
 * @param {number} [options.band=16] - Rows to a job: small enough that the workers end together, though some rows are quicker than others.
 * @param {number} [options.pageRows=64] - Rows baked between two frames on the page's own thread.
 * @returns {LandBake}
 */
export function createLandBake({ pool, yieldFrame, cache, band = 16, pageRows = 64 }) {
  let uncached = false;
  const rowsOnPage = (rows, bake) => bakeRowBands(rows, pageRows, bake, yieldFrame);

  async function rowsOnPool(job, input, rows, grids, from = 0, to = rows) {
    if (!pool.pooled()) return false;
    try {
      await fillRowBands(grids, rows, { bandSize: band, request: (j0, j1) => pool.run(job, { ...input, j0, j1 }), from, to });
      return true;
    } catch {
      return false; // the pool already logged the refused job
    }
  }

  async function rows(job, input, count, grids, bake) {
    if (!(await rowsOnPool(job, input, count, grids))) await rowsOnPage(count, bake);
  }

  function tell(job, input) {
    if (pool.pooled()) pool.runOnEach(job, input).catch(() => {});
  }

  async function stage(job, input, here) {
    const done = pool.pooled() ? await pool.run(job, input).catch(() => null) : null;
    return done ?? here();
  }

  async function kept(name, arrays, bake) {
    if (cache.hasKept(name) && (await cache.takeKept(name, arrays()))) return true;
    await bake();
    uncached = true;
    // Give the main thread a frame breath after an uncached bake before persisting grids to IndexedDB
    // or starting subsequent land/set work, so late worker cleanup and GC never stack onto the next step.
    await yieldFrame();
    cache.keep(name, arrays());
    return false;
  }

  const bakedUncached = () => uncached;

  return { rowsOnPage, rowsOnPool, rows, tell, stage, kept, bakedUncached };
}
