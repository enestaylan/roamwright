'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { fakeDriver } = require('./fake-driver.cjs');
const { captureCoverStrip } = require('./ground-cover-strip.cjs');

function meadow() {
  const position = {
    set: (x, y, z) => Object.assign(position, { x, y, z }),
    toArray: () => [position.x, position.y, position.z],
  };
  const world = {
    state: { mode: 'title', elapsed: 3 },
    env: { gust: 0.4 },
    space: { id: 'valley', ground: x => (x > 100 ? NaN : 2) },
    camera: { position, lookAt() {} },
    windU: { uWind: { value: { toArray: () => [world.state.elapsed, world.env.gust] } }, uWindAxis: { value: { toArray: () => [1, 0] } } },
    placePlayer() {},
    holdQuality() {},
  };
  return world;
}
const globals = { requestAnimationFrame: done => setImmediate(done) };

test('each still has its own instant of the wind, and the gust is held', async t => {
  t.mock.method(console, 'log', () => {});
  const driver = fakeDriver(meadow(), { globals }),
    winds = await captureCoverStrip(driver, { name: 'grass', address: 'location/mill', at: [10, 20], gust: 1, stills: 3, every: 0.5 });
  assert.deepEqual(winds, [
    [100, 1],
    [100.5, 1],
    [101, 1],
  ]);
  assert.deepEqual(
    driver.did.filter(([deed]) => deed === 'still').map(([, file]) => file),
    [0, 1, 2].map(n => path.join('out', `grass-${n}.jpg`)),
  );
});

test('a camera that is moved, and a place without ground, end the strip', async t => {
  t.mock.method(console, 'log', () => {});
  const moved = meadow(),
    strip = { name: 'grass', address: 'location/mill', at: [10, 20] };
  const onWait = ms => ms === 2500 && (moved.camera.position.x += 1);
  await assert.rejects(captureCoverStrip(fakeDriver(moved, { globals, onWait }), strip), /the camera moved/);
  await assert.rejects(captureCoverStrip(fakeDriver(meadow(), { globals }), { ...strip, at: [200, 0] }), /no ground at the place/);
});
