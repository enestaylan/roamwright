/**
 * Stills of the rooms behind a world's doors, each by day and by night. Every room is opened by its own address, so that rooms of different
 * lands each load as a visitor's page would.
 *
 *   const { runRoomStills } = require('roamwright/tools/room-stills.cjs');
 *   await runRoomStills(driver, { prefix: 'inn', rooms: ['taproom', 'cellar'], folder: 'place/' });
 * @module
 */
'use strict';

const SETTLES_MS = 2500; // the room's light and people, before a still

/**
 * The hours asked for, by what a still of each is called: `'0.34,0.68'` as `h034`, `h068`; by day and by night when none are.
 *
 * @param {string} [hours=''] From 0 to 1, 0.5 noon, with commas between.
 * @returns {Record<string, number>}
 */
function hoursOf(hours = '') {
  return hours ? Object.fromEntries(hours.split(',').map(hour => [`h${hour.replace('.', '')}`, +hour])) : { day: 0.45, night: 0.95 };
}

/**
 * Takes the stills, each saved as `<OUT>/<prefix>-<room>-<hour>.jpg`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.prefix='room']
 * @param {number} [options.width=932]
 * @param {number} [options.height=430]
 * @param {string} [options.quality='medium']
 * @param {string[]} [options.rooms] Their ids, which are the ids of their spaces; without them those that `listRooms` finds.
 * @param {() => string[]} [options.listRooms] Runs in the page and gives every room there is.
 * @param {string} [options.hours] See {@link hoursOf}.
 * @param {string} [options.folder=''] What stands before a room's id in its address.
 * @returns {Promise<string[]>} The names of the stills.
 */
async function runRoomStills(
  driver,
  { prefix = 'room', width = 932, height = 430, quality = 'medium', rooms, listRooms, hours, folder = '' } = {},
) {
  if (!rooms && !listRooms) throw new Error('name the rooms, or give listRooms');
  const { contract } = driver,
    saved = [],
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const context = await browser.newContext({ viewport: { width, height } });
    await driver.applyStorage(context, { quality, muted: '1' });
    const page = await context.newPage();
    page.on('pageerror', error => console.log('PAGE ERROR', error.message));
    if (!rooms) {
      await driver.enter(page, driver.routeUrl());
      rooms = await page.evaluate(listRooms);
    }
    for (const id of rooms) {
      await driver.enter(page, driver.routeUrl(folder + encodeURIComponent(id)));
      await page.waitForFunction(([debug, id]) => window[debug].space.id === id, [contract, id], { timeout: 60000 });
      await page.waitForTimeout(SETTLES_MS);
      for (const [when, hour] of Object.entries(hoursOf(hours))) {
        await page.evaluate(([debug, hour]) => Object.assign(window[debug].env, { flow: false, time: hour }), [contract, hour]);
        await page.waitForTimeout(SETTLES_MS);
        const still = `${prefix}-${id}-${when}`;
        await page.screenshot({ path: `${driver.OUT}/${still}.jpg`, type: 'jpeg', quality: 80 });
        console.log('saved', still, await page.evaluate(debug => window[debug].state.quality, contract));
        saved.push(still);
      }
    }
  } finally {
    await driver.closeBrowser(browser, 8000);
  }
  return saved;
}

module.exports = { hoursOf, runRoomStills };
