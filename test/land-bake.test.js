import assert from 'node:assert/strict';
import test from 'node:test';
import { cutRows } from '../runtime/workers/grid-rows.js';
import { createLandBake } from '../runtime/workers/land-bake.js';

const ROWS = 40;
// A grid of 40 rows of 3 numbers, each row's numbers its own row.
const bakeInto = grid => (j0, j1) => {
  for (let j = j0; j < j1; j++) grid.fill(j + 1, j * 3, j * 3 + 3);
};
const baked = () => {
  const grid = new Float32Array(ROWS * 3);
  bakeInto(grid)(0, ROWS);
  return grid;
};
// A pool whose workers answer `rows` by baking a band of a grid of their own, as a worker's entry would.
function fakePool({ pooled = true, fail = () => false } = {}) {
  const asked = [],
    told = [];
  return {
    asked,
    told,
    pooled: () => pooled,
    async run(job, input) {
      asked.push([job, input]);
      if (fail(job, input)) throw new Error('refused');
      if (job === 'rows') {
        const own = new Float32Array(ROWS * 3);
        bakeInto(own)(input.j0, input.j1);
        return cutRows([own], ROWS, input.j0, input.j1);
      }
      return 'done on a worker';
    },
    async runOnEach(job, input) {
      told.push([job, input]);
    },
  };
}
const yieldFrame = () => Promise.resolve();

test('rows are baked on the pool a band at a time and put in their place', async () => {
  const pool = fakePool(),
    bake = createLandBake({ pool, yieldFrame, band: 16 }),
    grid = new Float32Array(ROWS * 3);
  assert.equal(await bake.rowsOnPool('rows', { land: 'a' }, ROWS, [grid]), true);
  assert.deepEqual(grid, baked());
  assert.deepEqual(
    pool.asked.map(([, input]) => [input.land, input.j0, input.j1]),
    [
      ['a', 0, 16],
      ['a', 16, 32],
      ['a', 32, 40],
    ],
  );
  const part = new Float32Array(ROWS * 3);
  assert.equal(await bake.rowsOnPool('rows', {}, ROWS, [part], 8, 24), true);
  assert.equal(part[7 * 3], 0);
  assert.equal(part[8 * 3], 9);
  assert.equal(part[24 * 3], 0);
});

test('with no pool, or a job refused, the page bakes the rows itself between frames', async () => {
  const grid = new Float32Array(ROWS * 3);
  let frames = 0;
  const none = createLandBake({ pool: fakePool({ pooled: false }), yieldFrame: async () => void frames++, pageRows: 10 });
  assert.equal(await none.rowsOnPool('rows', {}, ROWS, [grid]), false);
  await none.rows('rows', {}, ROWS, [grid], bakeInto(grid));
  assert.deepEqual(grid, baked());
  assert.equal(frames, 4, 'a frame is given back after every ten rows');

  const pool = fakePool({ fail: (job, input) => input.j0 === 16 }),
    failing = createLandBake({ pool, yieldFrame }),
    again = new Float32Array(ROWS * 3);
  assert.equal(await failing.rowsOnPool('rows', {}, ROWS, [again]), false);
  await failing.rows('rows', {}, ROWS, [again], bakeInto(again));
  assert.deepEqual(again, baked(), 'the same numbers, whoever works them out');
});

test('a stage over the whole grid runs on a worker, or here', async () => {
  const pool = fakePool({ fail: job => job === 'erode' }),
    bake = createLandBake({ pool, yieldFrame });
  assert.equal(await bake.stage('horizon', {}, () => 'done here'), 'done on a worker');
  assert.equal(await bake.stage('erode', {}, () => 'done here'), 'done here');
  assert.equal(
    await createLandBake({ pool: fakePool({ pooled: false }), yieldFrame }).stage('horizon', {}, () => 'done here'),
    'done here',
  );
});

test('every worker is told what the next rows are worked out from, where there are workers', () => {
  const pool = fakePool();
  createLandBake({ pool, yieldFrame }).tell('ground', { heights: 1 });
  assert.deepEqual(pool.told, [['ground', { heights: 1 }]]);
  const none = fakePool({ pooled: false });
  createLandBake({ pool: none, yieldFrame }).tell('ground', {});
  assert.deepEqual(none.told, []);
});

test('a bake is kept, and taken as kept on a later visit', async () => {
  const store = new Map(),
    cache = {
      hasKept: name => store.has(name),
      takeKept: async (name, arrays) => {
        arrays.forEach((array, i) => array.set(store.get(name)[i]));
        return true;
      },
      keep: (name, arrays) =>
        void store.set(
          name,
          arrays.map(array => array.slice()),
        ),
    },
    bake = createLandBake({ pool: fakePool(), yieldFrame, cache }),
    first = new Float32Array(ROWS * 3);
  let bakes = 0;
  const work = grid => async () => {
    bakes++;
    bakeInto(grid)(0, ROWS);
  };
  assert.equal(await bake.kept('a land', () => [first], work(first)), false);
  const second = new Float32Array(ROWS * 3);
  assert.equal(await bake.kept('a land', () => [second], work(second)), true);
  assert.equal(bakes, 1);
  assert.deepEqual(second, baked());
  // a kept bake that cannot be read is baked again
  cache.takeKept = async () => false;
  const third = new Float32Array(ROWS * 3);
  assert.equal(await bake.kept('a land', () => [third], work(third)), false);
  assert.equal(bakes, 2);
  assert.equal(bake.bakedUncached(), true);
});

test('kept yields a frame after an uncached bake before persisting to cache', async () => {
  const order = [];
  const cache = {
    hasKept: () => false,
    takeKept: async () => false,
    keep: () => order.push('keep'),
  };
  const bake = createLandBake({
    pool: fakePool(),
    yieldFrame: async () => void order.push('yield'),
    cache,
  });
  assert.equal(bake.bakedUncached(), false);
  await bake.kept(
    'fresh',
    () => [new Float32Array(ROWS * 3)],
    async () => void order.push('bake'),
  );
  assert.deepEqual(order, ['bake', 'yield', 'keep']);
  assert.equal(bake.bakedUncached(), true);
});
