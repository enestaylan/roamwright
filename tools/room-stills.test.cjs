/** The stills of rooms and the levels of sounds: what is opened, how a still is called, and the figures told of several takes. */
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { hoursOf, runRoomStills } = require('./room-stills.cjs');
const { levelsOf } = require('./sound-levels.cjs');

test('every room the page lists is opened by its address and shot at each hour', async t => {
  const opened = [],
    env = {};
  t.after(() => delete globalThis.window);
  const page = {
    on() {},
    evaluate: async (work, arg) => work(arg),
    waitForFunction: async (is, arg) => assert.ok(is(arg)),
    waitForTimeout: async () => {},
    screenshot: async () => {},
  };
  const driver = {
    contract: 'WORLD',
    GPU: {},
    OUT: 'out',
    chromium: { launch: async () => ({ newContext: async () => ({ newPage: async () => page }) }) },
    applyStorage: async (context, kept) => assert.equal(kept.quality, 'high'),
    routeUrl: (address = '') => address,
    enter: async (_, address) => {
      opened.push(address);
      globalThis.window = { WORLD: { space: { id: address.split('/').at(-1) }, env, state: { quality: 'high' } } };
    },
    closeBrowser: async () => {},
  };
  const saved = await runRoomStills(driver, {
    prefix: 'inn',
    quality: 'high',
    folder: 'place/',
    listRooms: () => ['taproom', 'cellar'],
    hours: '0.34',
  });
  assert.deepEqual(saved, ['inn-taproom-h034', 'inn-cellar-h034']);
  assert.deepEqual(opened, ['', 'place/taproom', 'place/cellar']);
  assert.deepEqual(env, { flow: false, time: 0.34 });
  await assert.rejects(runRoomStills(driver), /name the rooms/);
  assert.deepEqual(hoursOf(), { day: 0.45, night: 0.95 });
});

test('of the takes of a sound the middle and the loudest are told', () => {
  const takes = [-20, -30, -25].map(loudest => ({ loudest, peak: loudest + 10, heard: 1 }));
  assert.deepEqual(levelsOf(takes), { middle: -25, loudest: -20, peak: -10, heard: 1 });
});
