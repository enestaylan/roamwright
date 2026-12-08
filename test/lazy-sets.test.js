import assert from 'node:assert/strict';
import test from 'node:test';
import { createBreather, createLazySets } from '../runtime/lazy-sets.js';

test('a set is fetched and built once, after the sets it needs, and only when asked for', async () => {
  const order = [],
    loads = [];
  const sets = createLazySets({
    build: async (id, builder) => {
      await builder();
      order.push(id);
    },
  });
  const set = (id, needs = []) => ({
    x: 0,
    z: 0,
    range: 50,
    needs,
    load: async () => {
      loads.push(id);
      return async () => {};
    },
  });
  sets.declare('place', set('place'));
  sets.declare('camp', set('camp', ['place']));
  sets.declare('far', { ...set('far'), x: 1000 });
  assert.equal(sets.stands('camp'), false);
  assert.equal(sets.stands('never declared'), true);
  assert.equal(loads.length, 0, 'nothing is fetched until someone asks');
  const [first, second] = await Promise.all([sets.raise('camp'), sets.raise('camp')]);
  assert.equal(first && second, true);
  assert.deepEqual(order, ['place', 'camp']);
  assert.deepEqual(loads.sort(), ['camp', 'place']);
  assert.equal(sets.stands('camp') && sets.stands('place'), true);
  assert.equal(await sets.raise('camp'), true, 'a set that stands is not built again');
  assert.deepEqual(order, ['place', 'camp']);
  assert.deepEqual(
    sets.declared().map(s => s.id),
    ['far'],
  );
});

test('sets within reach are raised, the nearest one at a time as a visitor comes near', async () => {
  const built = [];
  let release;
  const sets = createLazySets({
    build: (id, builder) =>
      new Promise(resolve => {
        built.push(id);
        release = resolve;
        builder();
      }),
  });
  const at = (x, range) => ({ x, z: 0, range, load: async () => () => {} });
  sets.declare('near', at(10, 40));
  sets.declare('nearer', at(4, 40));
  sets.declare('far', at(500, 40));
  sets.raiseNearest(0, 0);
  sets.raiseNearest(0, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(built, ['nearer'], 'one at a time, the nearest first');
  release();
  await sets.raise('nearer');
  sets.raiseNearest(0, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(built, ['nearer', 'near']);
  release();
  await sets.raise('near');
  const within = sets.raiseWithin(490, 0);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(built, ['nearer', 'near', 'far']);
  release();
  assert.deepEqual(await within, [true]);
});

test('a set whose builder cannot be fetched is told once and asked for again the next time', async () => {
  const told = [];
  let online = false;
  const sets = createLazySets({ build: async () => {}, unfetched: id => told.push(id) });
  const load = () => (online ? Promise.resolve(() => {}) : Promise.reject(new Error('offline')));
  sets.declare('place', { x: 0, z: 0, range: 10, load });
  sets.declare('camp', { x: 0, z: 0, range: 10, load, needs: ['place'] });
  assert.equal(await sets.raise('camp'), false);
  assert.deepEqual(told, ['camp'], 'the needed set fails quietly: its asker tells');
  assert.equal(sets.stands('camp'), false);
  online = true;
  assert.equal(await sets.raise('camp'), true);
  assert.equal(sets.stands('camp') && sets.stands('place'), true);
});

test('a breather gives a frame back only after its budget of building, and never behind a loading bar', async () => {
  let now = 0,
    frames = 0,
    bar = true;
  const breathe = createBreather({ budgetMs: 6, behindBar: () => bar, yieldFrame: async () => void frames++, clock: () => now });
  now = 50;
  await breathe();
  assert.equal(frames, 0, 'behind the bar nothing is given back');
  bar = false;
  await breathe();
  assert.equal(frames, 1);
  now = 53;
  await breathe();
  assert.equal(frames, 1, 'within the budget it goes on');
  now = 57;
  await breathe();
  assert.equal(frames, 2);
});

test('raiseWithin prefetches due sets in parallel and builds them one at a time, nearest first', async () => {
  const fetched = [],
    started = [],
    finished = [];
  let inFlight = 0,
    maxConcurrent = 0;
  const sets = createLazySets({
    build: async (id, builder) => {
      started.push(id);
      inFlight++;
      maxConcurrent = Math.max(maxConcurrent, inFlight);
      await builder();
      await new Promise(resolve => setTimeout(resolve, 5));
      inFlight--;
      finished.push(id);
    },
  });
  const make = (id, x) => ({
    x,
    z: 0,
    range: 100,
    load: async () => {
      fetched.push(id);
      return async () => {};
    },
  });
  sets.declare('farther', make('farther', 50));
  sets.declare('closest', make('closest', 10));
  sets.declare('middle', make('middle', 30));
  const res = await sets.raiseWithin(0, 0);
  assert.deepEqual(res, [true, true, true]);
  assert.equal(fetched.length, 3);
  assert.deepEqual(started, ['closest', 'middle', 'farther']);
  assert.deepEqual(finished, ['closest', 'middle', 'farther']);
  assert.equal(maxConcurrent, 1, 'never builds two sets concurrently');
});
