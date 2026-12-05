import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { castArrays } from '../motion/animal-cattle-cast.js';
import { createLivestockCache, DEFAULT_LIVESTOCK_CASTS } from '../rendering/farm-livestock.js';

test('createLivestockCache casts cattle, sheep, oxen, and fallen poses synchronously', () => {
  assert.deepEqual(Object.keys(DEFAULT_LIVESTOCK_CASTS), ['cow', 'sheep', 'ox']);
  assert.equal(DEFAULT_LIVESTOCK_CASTS.cow.length, 4);
  assert.equal(DEFAULT_LIVESTOCK_CASTS.sheep.length, 4);
  assert.equal(DEFAULT_LIVESTOCK_CASTS.ox.length, 1);

  const cache = createLivestockCache();
  assert.equal(cache.castFarmBeasts(), null);
  assert.equal(cache.takeFarmBeasts(), null);

  for (const geo of [
    cache.cattleGeometry(true, false),
    cache.cattleGeometry(false, true, 'cow'),
    cache.cattleGeometry(false, false, 'ox'),
    cache.cattleGeometry(false, false, 'ox', true),
    cache.sheepGeometry(true, false),
    cache.sheepGeometry(false, true),
  ]) {
    assert.ok(geo instanceof THREE.BufferGeometry);
    assert.ok(geo.attributes.position.count > 0);
    assert.ok(geo.attributes.normal.count > 0);
    geo.dispose();
  }
});

test('createLivestockCache pre-casts via worker pool, consumes once, bypasses fallen, and recovers on error', async () => {
  const calls = [];
  let fail = false;
  let pooled = true;

  const cache = createLivestockCache({
    pooled: () => pooled,
    run: (job, spec) => {
      calls.push([job, spec.build, spec.casts.length]);
      if (fail) return Promise.reject(new Error('pool error'));
      return Promise.resolve(castArrays(spec));
    },
  });

  const promise = cache.castFarmBeasts();
  assert.ok(promise instanceof Promise);
  assert.equal(cache.takeFarmBeasts(), promise);
  await promise;

  assert.deepEqual(calls, [
    ['farm beasts', 'cow', 4],
    ['farm beasts', 'sheep', 4],
    ['farm beasts', 'ox', 1],
  ]);

  // Fallen pose must bypass the cached standing ox without consuming it.
  const fallen = cache.cattleGeometry(false, false, 'ox', true);
  assert.ok(fallen.attributes.position.count > 0);
  fallen.dispose();

  // Cached standing ox is still present and returned once.
  const ox = cache.cattleGeometry(false, false, 'ox');
  assert.ok(ox.attributes.position.count > 0);
  ox.dispose();

  // Sheep and cow entries are consumed on first read; second read falls back synchronously.
  const sheep1 = cache.sheepGeometry(true, false);
  const sheep2 = cache.sheepGeometry(true, false);
  assert.notEqual(sheep1, sheep2);
  assert.equal(sheep1.attributes.position.count, sheep2.attributes.position.count);
  sheep1.dispose();
  sheep2.dispose();

  // Worker failure clears any partial state and leaves synchronous fallback intact.
  fail = true;
  await cache.castFarmBeasts();
  const recovered = cache.cattleGeometry(false, true, 'cow');
  assert.ok(recovered.attributes.position.count > 0);
  recovered.dispose();

  cache.clear();
  assert.equal(cache.takeFarmBeasts(), null);

  pooled = false;
  assert.equal(cache.castFarmBeasts(), null);
});
