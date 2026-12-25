// Multi-land, interior, and scene smoke tour runner built on a Roamwright page driver.
// Visits configured lands, interior visions, and scenes in one browser session, printing page and console errors
// tagged with the stage where they happened.
'use strict';

/**
 * Normalizes tour runner options with defaults.
 *
 * @param {object} [options]
 * @param {Array<object>} [options.stops=[]] Ordered tour steps (`enter`, `visions`, `sceneIndex`, `sceneMatch`).
 * @param {number} [options.timeoutSeconds=7200] Maximum run time before the driver aborts.
 * @param {{ width: number, height: number }} [options.viewport]
 * @returns {{ stops: Array<object>, timeoutSeconds: number, viewport: { width: number, height: number } }}
 */
function parseTourOptions({ stops = [], timeoutSeconds = 7200, viewport = { width: 1280, height: 720 } } = {}) {
  if (!Array.isArray(stops)) throw new Error('world-tour: stops must be an array');
  return {
    stops,
    timeoutSeconds: +timeoutSeconds || 7200,
    viewport: { width: +viewport.width || 1280, height: +viewport.height || 720 },
  };
}

/**
 * Checks whether the page is in play mode inside the requested space id.
 * Passed to `page.waitForFunction`; must remain self-contained.
 *
 * @param {{ debug: string, spaceId: string }} arg
 * @returns {boolean}
 */
function waitSpaceInPage({ debug, spaceId }) {
  const app = window[debug];
  return !!(app && app.space && app.space.id === spaceId && app.state.mode === 'play');
}

/**
 * Enters a vision/interior space by id.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string }} arg
 */
function enterVisionInPage({ debug, id }) {
  window[debug].enterVision(id);
}

/**
 * Leaves the current vision/interior space back to the parent world.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 */
function leaveVisionInPage({ debug }) {
  window[debug].leaveVision();
}

/**
 * Starts a catalog scene either by 1-based index or by matching space, group, and label substrings.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, index?: number, space?: string, group?: string|number, titleIncludes?: string, textIncludes?: string }} arg
 */
function startTourSceneInPage({ debug, index, space, group, titleIncludes, textIncludes }) {
  const app = window[debug];
  const ev =
    index !== undefined
      ? app.scenes[index - 1]
      : app.scenes.find(e => {
          if (space !== undefined && e.space !== space) return false;
          // Serialized into the page, so the group test cannot close over the Node helper.
          if (group !== undefined && e.group !== String(group) && !e.group.startsWith(String(group) + ':')) return false;
          if (titleIncludes && !e.label.includes(titleIncludes)) return false;
          if (textIncludes && !e.label.includes(textIncludes)) return false;
          return true;
        });
  if (!ev) throw new Error(`world-tour: no scene matched ${JSON.stringify({ index, space, group, titleIncludes, textIncludes })}`);
  app.startScene(ev.id);
}

/**
 * Checks whether the scene director has reached past `minTime` seconds.
 * Passed to `page.waitForFunction`; must remain self-contained.
 *
 * @param {{ debug: string, minTime: number }} arg
 * @returns {boolean}
 */
function waitSceneTimeInPage({ debug, minTime }) {
  const app = window[debug];
  return !!(app && app.director && app.director.ev && app.director.t > minTime);
}

/**
 * Ends the currently playing scene.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 */
function endTourSceneInPage({ debug }) {
  window[debug].endScene();
}

/**
 * Reads the active scene title from the scene director.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {string}
 */
function readTourTitleInPage({ debug }) {
  return window[debug].director.ev.title;
}

/**
 * Reads the step durations from `loadTimes`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {number[]}
 */
function readTourLoadTimesInPage({ debug }) {
  return window[debug].loadTimes.map(x => x[1]);
}

/**
 * Runs a configured multi-land, interior, and scene smoke tour through a Roamwright page driver.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options] Tour options (`stops`, `timeoutSeconds`, `viewport`).
 * @returns {Promise<{ errors: string[] }>}
 */
async function runWorldTour(driver, options = {}) {
  const { stops, timeoutSeconds, viewport } = parseTourOptions(options);
  driver.longRun(timeoutSeconds);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport });
  const errs = new Set();
  const seen = new Set();
  let stage = 'start';
  page.on('pageerror', e => {
    const k = e.message.slice(0, 60);
    if (!seen.has(k)) {
      seen.add(k);
      console.log('PAGE ERROR at stage', stage, '\n', (e.stack || '').split('\n').slice(0, 6).join('\n'));
    }
  });
  page.on('console', m => {
    if (m.type() === 'error') errs.add('console ' + m.text().slice(0, 200));
  });
  const enterLand = async address => {
    await driver.enter(page, driver.routeUrl(address || ''), { waitUntil: 'load', titledMs: 180000 });
    await page.waitForTimeout(2500);
  };
  const waitSpace = spaceId => page.waitForFunction(waitSpaceInPage, { debug, spaceId }, { timeout: 120000 });

  for (const stop of stops) {
    if (stop.stage) stage = stop.stage;
    if (stop.type === 'enter') {
      await enterLand(stop.address || '');
      if (stop.space) await waitSpace(stop.space);
      if (stop.logLoadTimes) {
        const times = await page.evaluate(readTourLoadTimesInPage, { debug });
        console.log(`${stop.label || stop.space || stop.address || 'page'} ok`, JSON.stringify(times));
      }
    } else if (stop.type === 'visions') {
      const returnSpace = stop.returnSpace || 'world';
      for (const id of stop.ids || []) {
        await page.evaluate(enterVisionInPage, { debug, id });
        await waitSpace(id);
        await page.waitForTimeout(1500);
        console.log('entered', id);
        stage = 'after ' + id;
        await page.evaluate(leaveVisionInPage, { debug });
        await waitSpace(returnSpace);
        await page.waitForTimeout(800);
      }
    } else if (stop.type === 'sceneIndex') {
      const minTime = stop.minTime ?? 9;
      await page.evaluate(startTourSceneInPage, { debug, index: stop.index });
      await page.waitForFunction(waitSceneTimeInPage, { debug, minTime }, { timeout: 90000 });
      stage = 'scene ' + stop.index;
      console.log('scene', stop.index, await page.evaluate(readTourTitleInPage, { debug }));
      if (stop.endAfter !== false) {
        await page.evaluate(endTourSceneInPage, { debug });
        await page.waitForTimeout(3500);
      }
    } else if (stop.type === 'sceneMatch') {
      if (stop.endBefore) {
        await page.evaluate(endTourSceneInPage, { debug });
        await page.waitForTimeout(3500);
      }
      const minTime = stop.minTime ?? 4;
      await page.evaluate(startTourSceneInPage, {
        debug,
        space: stop.space,
        group: stop.group,
        titleIncludes: stop.titleIncludes,
        textIncludes: stop.textIncludes,
      });
      await page.waitForFunction(waitSceneTimeInPage, { debug, minTime }, { timeout: 60000 });
      console.log('scene', await page.evaluate(readTourTitleInPage, { debug }));
    } else {
      throw new Error(`world-tour: unknown stop type "${stop.type}"`);
    }
  }

  const errors = [...errs];
  console.log(errors.length ? errors.join('\n') : 'no errors');
  await browser.close();
  return { errors };
}

module.exports = {
  endTourSceneInPage,
  enterVisionInPage,
  leaveVisionInPage,
  parseTourOptions,
  readTourLoadTimesInPage,
  readTourTitleInPage,
  runWorldTour,
  startTourSceneInPage,
  waitSceneTimeInPage,
  waitSpaceInPage,
};
