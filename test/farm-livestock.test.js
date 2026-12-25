import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { castArrays } from '../rendering/animals/animal-cattle-cast.js';
import { createLivestockCache, DEFAULT_LIVESTOCK_CASTS } from '../rendering/animals/farm-livestock.js';

const isBeast = geometry => {
  assert.ok(geometry instanceof THREE.BufferGeometry);
  assert.ok(geometry.attributes.position.count > 0);
  assert.equal(geometry.attributes.normal.count, geometry.attributes.position.count);
};

test('livestock is cast over the frames of a page with no pool, standing, grazing and fallen', async () => {
  assert.deepEqual(
    Object.entries(DEFAULT_LIVESTOCK_CASTS).map(([build, casts]) => [build, casts.length]),
    [['ox', 1]],
  );
  const stock = createLivestockCache();
  for (const geometry of await Promise.all([
    stock.cattleGeometry(true, 2),
    stock.cattleGeometry(false, 0, 'cow'),
    stock.cattleGeometry(false, 1, 'cow'),
    stock.cattleGeometry(false, 2, 'ox'),
    stock.cattleGeometry(false, 2, 'ox', true),
    stock.cattleGeometry(true, 2, 'sheep'),
  ]))
    isBeast(geometry);
});

test('a pool casts what a land orders ahead, each taken once, and whatever else is asked for as it is asked', async () => {
  const calls = [];
  let fail = false;
  const stock = createLivestockCache({
    run: async (job, spec) => {
      calls.push([job, spec.build, spec.casts.length]);
      if (fail) throw new Error('no workers');
      return castArrays(spec);
    },
  });
  stock.castFarmBeasts();
  assert.deepEqual(calls.splice(0), [['farm beasts', 'ox', 1]]);
  isBeast(await stock.cattleGeometry(false, 2, 'ox'));
  assert.equal(calls.length, 0, 'the ox was ordered');
  isBeast(await stock.cattleGeometry(false, 2, 'ox', true));
  assert.deepEqual(calls.splice(0), [['farm beasts', 'ox', 1]], 'a fallen one was not');
  const sheep = await stock.cattleGeometry(true, 2, 'sheep');
  assert.notEqual(sheep, await stock.cattleGeometry(true, 2, 'sheep'));
  assert.equal(calls.splice(0).length, 2, 'and a second is cast again');
  fail = true;
  stock.clear();
  stock.castFarmBeasts();
  await assert.rejects(stock.cattleGeometry(false, 2, 'ox'), /no workers/);
});
