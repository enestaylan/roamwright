/**
 * The order a land's ground is baked in, so that every core has work from the first row to the last: its rows and those of its further
 * sheet on all workers, then the wear of its hills on one while the others let their rows go, then the horizon's angles on one and its
 * open country on another while the page works out the normals. Each stage is a job of a pool's worker, or done here where there is no
 * pool or the job is refused (`land-bake.js`); the land says what each of them is.
 *
 * ```js
 * import { bakeLandInOrder } from 'roamwright/runtime/workers/land-shaping.js';
 *
 * const heights = new Float32Array(64 * 64),
 *   onPage = { rowsOnPool: async () => false, rowsOnPage: async (rows, bake) => bake(0, rows), stage: async (job, input, here) => here() };
 * await bakeLandInOrder(onPage, {
 *   rows: [{ job: 'rows', input: {}, rows: 64, grids: [heights], bake: (from, to) => heights.fill(12, from * 64, to * 64) }],
 *   wear: { job: 'wear', input: { heights }, here: () => heights, into: heights },
 * });
 * ```
 *
 * @level place
 * @need a land of a million points baked in seconds, with its wear, its horizon and its woods each on a core of its own
 * @module
 */

/**
 * A stage over whole grids: the `job` a worker does with `input`, `here` the same on the page, and `into` where its result is put: the
 * grid it makes, or the grids by the names it has them under. What was made in place, here, is left.
 * @typedef {{ job: string, input: object, here: () => any, into: ArrayLike<number> | Record<string, ArrayLike<number>> }} LandStage
 */

/**
 * The rows of a sheet: the `job` a worker bakes a band of them with, from `input` and the band's `j0` and `j1`; how many `rows` there
 * are; the `grids` they fill; and `bake`, the same on the page.
 * @typedef {{ job: string, input: object, rows: number, grids: ArrayLike<number>[], bake: (from: number, to: number) => void }} LandRows
 */

// Puts what a stage made where it belongs.
function put({ into }, made) {
  if (!ArrayBuffer.isView(into)) for (const name in into) put({ into: into[name] }, made[name]);
  else if (made !== into) into.set(made);
}

/**
 * Bakes a land's ground.
 * @param {Pick<import('./land-bake.js').LandBake, 'rowsOnPool' | 'rowsOnPage' | 'stage'>} runner - The world's bake runner (`createLandBake`).
 * @param {object} land
 * @param {LandRows[]} land.rows - The rows of its sheets, its own first; all are asked of the pool together, and where one is refused the page bakes them all.
 * @param {() => void} [land.afterRows] - Called once the rows are done, for what a worker can do beside the rest.
 * @param {LandStage} land.wear - What weather makes of the finished heights,
 * @param {() => void} [land.afterWear] - and what is done once it is in place.
 * @param {(renewed: boolean) => (Promise<unknown> | null)} [land.release] - Has the workers let go of their rows, once the wear is under way; waited for at the end. Null where there are none.
 *   `renewed` says that the workers themselves have gone, with all they held.
 * @param {{ renew: () => boolean, successors: (jobs: string[]) => void, jobs: string[], early?: boolean }} [land.takeOver] - The pool's `renew` and
 *   `successors` (`pool.js`), for a device short of memory: the workers of the rows go once those are in, and others take over that have fetched the
 *   scripts of the `jobs` that follow the ground meanwhile. `early` where those jobs are asked for in `release` already.
 * @param {LandStage[]} [land.stages] - What is worked out over the worn heights, each on a worker of its own, all started together. The last is taken
 *   first, as what the page's `normals` lay over the ground comes after it; the others while they ran beside those.
 * @param {() => void} [land.normals] - The normals, and what follows from slopes, on the page once the last stage is taken.
 * @param {() => void} [land.finish] - What is left once every stage is taken.
 * @returns {Promise<void>} Once every grid is whole and the workers have let go.
 */
export async function bakeLandInOrder(
  { rowsOnPool, rowsOnPage, stage },
  {
    rows,
    afterRows = () => {},
    wear,
    afterWear = () => {},
    release = () => null,
    stages = [],
    normals = () => {},
    finish = () => {},
    takeOver: { renew = () => false, successors = () => {}, jobs = [], early = false } = {},
  },
) {
  const baking = Promise.all(rows.map(({ job, input, rows: count, grids }) => rowsOnPool(job, input, count, grids)));
  successors(early ? jobs : []);
  const baked = await baking;
  if (!baked.every(Boolean)) for (const { rows: count, bake } of rows) await rowsOnPage(count, bake);
  afterRows();
  const renewed = renew();
  const run = ({ job, input, here }) => stage(job, input, here),
    wearing = run(wear),
    released = release(renewed);
  put(wear, await wearing);
  afterWear();
  if (!early) successors(jobs);
  const started = stages.map(made => ({ made, done: run(made) })),
    last = started.pop();
  if (last) put(last.made, await last.done);
  normals();
  for (const { made, done } of started) put(made, await done);
  finish();
  if (!early) renew();
  await released;
}
