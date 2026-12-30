---
title: runtime/workers
---

# runtime/workers

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/workers/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A builder that asks a pool of workers and still runs where there is none

`runHere` of `runtime/workers/run-here.js` ([Matter and motion](matter.md)). Work that a pool of workers would do, done on the page.

```js
import { runHere } from 'roamwright/runtime/workers/run-here.js';

const squares = await runHere('squares', () => [1, 2, 3], () => [1, 4, 9]);
```

## A land of a million points baked in seconds, with its wear, its horizon and its woods each on a core of its own

`bakeLandInOrder` of `runtime/workers/land-shaping.js` ([Groups and places](place.md)). The order a land's ground is baked in, so that every core has work from the first row to the last: its rows and those of its further sheet on all workers, then the wear of its hills on one while the others let their rows go, then the horizon's angles on one and its open country on another while the page works out the normals. Each stage is a job of a pool's worker, or done here where there is no pool or the job is refused (`land-bake.js`); the land says what each of them is.

```js
import { bakeLandInOrder } from 'roamwright/runtime/workers/land-shaping.js';

const heights = new Float32Array(64 * 64),
  onPage = { rowsOnPool: async () => false, rowsOnPage: async (rows, bake) => bake(0, rows), stage: async (job, input, here) => here() };
await bakeLandInOrder(onPage, {
  rows: [{ job: 'rows', input: {}, rows: 64, grids: [heights], bake: (from, to) => heights.fill(12, from * 64, to * 64) }],
  wear: { job: 'wear', input: { heights }, here: () => heights, into: heights },
});
```

**Gives back:** Once every grid is whole and the workers have let go.

## A land's ground baked on every core

`createLandBake` of `runtime/workers/land-bake.js` ([Parts](part.md)). Baking a land's ground on every core. A bake is rows of arithmetic over noise, each row worked out from the land's layout alone: the rows are handed to a pool's workers a band at a time, whichever worker is free taking the next, and each band is put in its place as it comes back (`grid-rows.js`). The numbers are the same to the last bit whoever works them out, so where there are no workers, or one fails, the page bakes the rows itself, a few between two frames. Whole-grid stages that follow the rows (rain's wear, horizon angles) go to one worker the same way, and the finished grids are kept between visits (`grid-cache.js`).

```js
import { createLandBake } from 'roamwright/runtime/workers/land-bake.js';

const bake = createLandBake({ pool, yieldFrame: () => new Promise(requestAnimationFrame) });
```

## A large mesh sent to the graphics card over several frames

`createHandOver` of `runtime/workers/hand-over.js` ([Parts](part.md)). Hands buffers to the graphics card a part at a time, so that a large mesh that has just been built does not hold the frame that first draws it.

```js
import { createHandOver } from 'roamwright/runtime/workers/hand-over.js';

const handOver = createHandOver({ painted: () => new Promise(requestAnimationFrame), frameShare: () => 2e6 });
```

**Gives back:** The share, in bytes: `frameShare()` is all of it, `shareLeft()` what is left, `frameFull()` whether none is; `countHanded(bytes)` takes from it, `nextShare(paint)` promises the next frame's, and `frameDrawn()`, after each frame, gives it. The work: `handToCard(roots, signal)` promises when all of `roots` is on the card; `paced(steps, signal)` runs a generator that yields the bytes it wrote at each step, a share a frame, and `drain(steps, signal)` runs one to its end at once. `heldBytes(geometry)` is what a geometry has still to hand over, `hasPending()` whether any work waits, `anyFrameDrawn()` whether a frame has been drawn yet, and `framesDrawn()` how many, for work worth doing once a drawn frame and not at every step of the world. **Shown by:** [from-map.js](../../examples/from-map.js).

## A table that every worker needs, worked out by one of them

`keptOnce` of `runtime/workers/kept-once.js` ([Matter and motion](matter.md)). What is worked out once in a script and kept, by its name: so that one worker of a page can hand it to the others, and none works it out again.

```js
import { keptBy, keptOnce, takeKept } from 'roamwright/runtime/workers/kept-once.js';

const circle = n => keptOnce(`circle ${n}`, () => Float32Array.from({ length: n }, (_, i) => Math.sin((i / n) * 2 * Math.PI)));
const things = keptBy(() => circle(64)); // in one worker: goes to the page as a message, and from it to the others
takeKept(things); // in another: circle(64) is there
```

**Gives back:** It is everybody's: not to be written to.

## A village or a fort built on a worker as one piece of work

`createRegionPass` of `runtime/workers/region-pass.js` ([Groups and places](place.md)). A place's builders run whole as one pass, on a worker of a pool or on the page, and what they make is handed back as plain data (structured-clone safe) for the page to lay (`createRegionPasses`). A pass changes nothing where it runs: what the builders leave in shared lists is taken back out. Worker-safe: no Three.js and no page.

```js
import { createRegionPass } from 'roamwright/runtime/workers/region-pass.js';

const begin = createRegionPass({ town: () => ({ items: [] }) });
const { quarter, space, done } = begin('valley'); // what the builders of the place add to
quarter.add({ form: 'cottage', x: 4, z: 2 }, []);
const built = done(); // plain data, for the page to lay
```

**Gives back:** `beginPass(land)`: a pass of a place on the land `land` (`'world'`): a town that gathers the far version's parts, a quarter that only notes the whole houses with the ids of their parts in the town, and a space that notes the colliders. `done(more)` returns all of it as plain data (`town`: its items, `houses`, `colliders`), with what each note took, and `more`.

## A worker that can import Three.js on a page without a bundler

`workerImports` of `runtime/workers/worker-imports.js` ([Matter and motion](matter.md)). Lets the workers of a page without a bundler load modules that name others as the page's import map does (`three`), since the map does not reach into a worker, and lets them all start at once, whatever they are made of.

```js
import { workerImports } from 'roamwright/runtime/workers/worker-imports.js';

const start = async () => new Worker(await workerImports('/world-worker.js', { three: '/three.module.js' }), { type: 'module' });
```

**Gives back:** What `new Worker(address, { type: 'module' })` takes. It holds for as long as the page does.

## A worker that does named jobs for the page

`attachWorker` of `runtime/workers/worker.js` ([Matter and motion](matter.md)). Handle named jobs on the worker side of the Roamwright pool protocol.

```js
import { attachWorker } from 'roamwright/runtime/workers/worker.js';

attachWorker({ port: self, jobs: { double: ({ value }) => value * 2 } });
```

**Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## A worker that does not hold for good what a few jobs needed once

`heldWhileAsked` of `runtime/workers/held-while.js` ([Matter and motion](matter.md)). A thing that is costly to work out and large to hold, for as long as somebody goes on asking for it: jobs that come one after another share it, and a while after the last of them it is let go. It is worked out again for whoever asks later.

```js
import { heldWhileAsked } from 'roamwright/runtime/workers/held-while.js';

const sheet = heldWhileAsked(() => new Float32Array(1 << 20));
sheet().length; // worked out
sheet().length; // there still
```

## One long piece of work that several ask for and nobody has to finish

`createWithdrawableTask` of `runtime/workers/withdrawable-task.js` ([Matter and motion](matter.md)). One long piece of work shared by everybody who asks for it while it runs, which can be called off when nobody wants it any more.

```js
import { createWithdrawableTask } from 'roamwright/runtime/workers/withdrawable-task.js';

const task = createWithdrawableTask(async (place, signal) => 'built ' + place);
const built = await task.request('the mill', true);
```

**Gives back:** `request(input, pinned)` gives the shared promise, `withdraw()` calls the work off unless it is pinned.

## People whose bodies are built off the page before anybody sees them

`createBodyOrders` of `runtime/workers/figure-orders.js` ([Wholes](whole.md)). People's bodies ordered from a worker pool ahead of need: building one is pure arithmetic (geometry/people/figure-body.js), the largest a page would do in a frame when someone first comes into sight. An order is asked for as soon as a person (or a crowd's look) is likely to be seen and is bound when it has come, a few a frame; the page never waits for one in a frame. Where workers cannot be had, or an order fails, the page builds the bodies itself.

```js
import { createBodyOrders } from 'roamwright/runtime/workers/figure-orders.js';

const { orderBodies } = createBodyOrders({ pooled: () => false, ready() {}, run: async () => [] }); // a page's own pool is `createWorkerPool`'s
```

**Gives back:** readyBodies(): has every worker fetch the job's script before the first order. orderBodies(look, seed, lods): the order of a person's bodies, those of `lods` (FAR_BODY or NEAR_BODY), whose `bodies` are null until they come (in the order of `lods`), whose `failed` is true if they never will, and whose `done` is kept either way; or null where workers cannot be had. orderCrowdLook(look, seed): the same, of a crowd's look. orderAhead(look, seed): sends for a crowd's look before there is a crowd; the first orderCrowdLook of that look and seed from any orders of this pool is given that order. orderAllAhead(asked, atOnce): the same for a list of `[look, seed]`, no more than `atOnce` of them with the workers at a time; one that a crowd asks for before its turn goes at once.

## Rows of a grid baked on a worker and put back in their place

`cutRows` of `runtime/workers/grid-rows.js` ([Matter and motion](matter.md)). Rows of baked grids, cut out to be sent from a worker and put back in their place on the page. A grid is a typed array of `rows` rows, with any number of values to a row (a height, three of a normal, four of a cover).

```js
import { cutRows, pasteRows } from 'roamwright/runtime/workers/grid-rows.js';

const heights = new Float32Array(65 * 65),
  band = cutRows([heights], 65, 0, 8); // on the worker
pasteRows([heights], 65, 0, band); // on the page
```

## Slow sums kept in the browser between visits

`createGridCache` of `runtime/workers/grid-cache.js` ([A page](page.md)). Keeps grids of numbers that take long to work out (heights, wear, shade) in the browser between visits, and throws them away when the code that made them changes.

```js
import { createGridCache } from 'roamwright/runtime/workers/grid-cache.js';

const grids = createGridCache({ database: 'haven', store: 'grids', revisions: { heights: 'a1' }, hintPrefix: 'haven:grid:' });
console.log(grids.hasKept('heights')); // false on a first visit: work them out, then `keep` them
```

**Gives back:** `hasKept(name)` answers at once; `takeKept(name, arrays)` fills the arrays and tells whether it could; `keep` stores them. None of them throws where the browser refuses storage.

## Something slow made only once, whoever asks

`createOnceEach` of `runtime/workers/once-each.js` ([Parts](part.md)). What takes long to make, made once for each thing it is asked of, however many ask: the skins of a kind, a carved block, a map.

```js
import { createOnceEach } from 'roamwright/runtime/workers/once-each.js';

const skinsOf = createOnceEach(async kind => [kind, 'made in a worker']);
skinsOf('moth') === skinsOf('moth'); // true: one order, one promise
```

**Gives back:** Gives what was made. What is asked for is a word, or a row of plain values: two rows that hold the same are one.

## To order a place from a worker and lay what comes back into the world

`createRegionPasses` of `runtime/workers/region-pass-lay.js` ([Groups and places](place.md)). The page's side of the places whose builders run whole as one pass (`createRegionPass`): it asks a pool for a pass, on a worker where there are workers and on the page where none answers, and lays what comes back. A place's own module only names its pass and lays what is its own beyond the common parts. Free of Three.js: what is laid goes through the world's own hooks.

```js
import { createRegionPasses } from 'roamwright/runtime/workers/region-pass-lay.js';

const pool = { prepareOnce() {}, runOrHere: (job, input, here) => here() }; // a page's own is `createWorkerPool`'s
const { regionPass, layPass } = createRegionPasses({
  ...{ pool, ground: { name: 'ground', input: () => ({}) }, addCollider: (land, collider) => land.push(collider) },
  passes: async () => () => ({ town: [], houses: [], colliders: [{ x: 4, z: 2, r: 3 }] }),
});
const colliders = [];
layPass(await regionPass('village', {}), {}, { add() {} }, colliders);
```

**Gives back:** `regionPass(job, input, cost, { load, ground, signal })`: the pass `job` with `input`, worth `cost` of the pool's ordinary jobs (so that short jobs pass a long one by), `load()` giving its builder on the page in place of `passes(job)`; `layPass(plan, town, quarter, space)`: the far parts into `town`, the whole houses into `quarter`, the colliders into `space`, and the rest through `lay`.

## Work done on other threads, so that the picture never waits

`createPool` of `runtime/workers/pool.js` ([A world](world.md)). Schedule jobs across workers, prepare per-worker data and release idle workers.

```js
import { createPool } from 'roamwright/runtime/workers/pool.js';

const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
// const { positions } = await pool.run('hill', { seed: 7 });
```

**Shown by:** [from-map.js](../../examples/from-map.js).
