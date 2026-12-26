'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { fakeDriver } = require('./fake-driver.cjs');
const { runPlacesAB } = require('./places-ab.cjs');

test('both builds are measured by turns, and the least run of a held place and the middle frame of a flight count', async t => {
  const said = [];
  t.mock.method(console, 'log', line => said.push(line));
  let runs = 0;
  const world = {
    player: {},
    env: {},
    state: { quality: 'medium' },
    space: { ground: () => 2 },
    placePlayer: (x, z) => Object.assign(world.player, { x, z }),
    holdQuality() {},
    holdSize() {},
    setFly() {},
    async bench(frames) {
      if (frames === 3) return {};
      runs++;
      return { ms: frames === 1 ? Math.abs(world.player.z) : 10 - (runs % 4), cpu: 1, calls: 5, tris: 2e6 };
    },
  };
  const driver = fakeDriver(world, {
    globals: { setTimeout: run => setImmediate(run) }, // the land comes at once
    devtools: { 'Runtime.getHeapUsage': { usedSize: 5e6, backingStorageSize: 7e6 } },
  });
  const rows = await runPlacesAB(driver, {
    address: 'location/mill',
    places: [
      [10, 20, 3, 0, 0],
      [0, 0, 30, 0, 0, 2, 0.5],
    ],
    base2: 'http://other.test/',
    rounds: 2,
  });
  assert.deepEqual(
    driver.did.filter(([deed]) => deed === 'open').map(([, where]) => where),
    ['location/mill', 'http://other.test/location/mill', 'location/mill', 'http://other.test/location/mill'],
  );
  assert.deepEqual(rows[0].mine, { ms: 7, script: 1, calls: 5, tris: 2e6, quality: 'medium' });
  assert.equal(rows[1].other.ms, 150); // the 75th of 150 frames two metres apart
  assert.equal(world.env.sceneRain, 0.5);
  assert.match(said[0], /^10,20,3,0,0 medium: this 7 ms \(script 1\), 5 calls, 2\.00 M triangles \| other 7 ms .* \| 0\.00 ms$/);
  assert.equal(said.at(-1), 'memory: this script 5 MB, buffers 7 MB | other script 5 MB, buffers 7 MB');
  await assert.rejects(runPlacesAB(driver, { address: '', places: [] }), /no second build/);
});
