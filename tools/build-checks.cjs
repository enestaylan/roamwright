// Small page checks a world runs against its built page through a page driver (page-driver.cjs):
// two builds' fixed views turn by turn, a page loaded twice in one profile, the opening view's bench at a held hour,
// and whether the title screen enters the world untouched.
'use strict';

/**
 * Keeps the least milliseconds seen for each named view (and the last quality seen) in `best`, from one round's rows.
 *
 * @param {Record<string, number|string>} best The running best of one build, changed in place.
 * @param {Array<[string, number, string]>} rows `[view name, ms, quality]` for each view of one round.
 * @returns {Record<string, number|string>} `best`.
 */
function keepLeast(best, rows) {
  for (const [name, ms, quality] of rows) {
    best[name] = Math.min(best[name] ?? Infinity, ms);
    best.q = quality;
  }
  return best;
}

/**
 * Lines comparing two builds' least view times: the name, this build's, the base's and their difference.
 *
 * @param {[Record<string, number|string>, Record<string, number|string>]} best This build's best, then the base's.
 * @returns {string[]} One line per view, then a line naming both builds' quality.
 */
function formatBuildAb([mine, base]) {
  const lines = [];
  for (const name of Object.keys(mine))
    if (name !== 'q')
      lines.push([name.padEnd(30), 'this', mine[name], 'base', base[name], 'diff', (mine[name] - base[name]).toFixed(2)].join(' '));
  lines.push(['quality', mine.q, base.q].join(' '));
  return lines;
}

/**
 * The line `runLoadTwice` prints for one visit: the address's path, which visit, the steps' sum and each step.
 *
 * @param {string} url The address opened.
 * @param {number} visit 0 for the first visit, 1 for the second.
 * @param {Array<[string, number]>} steps `[step, ms]` for each start-up step.
 * @param {string[]} errors Page and console errors seen.
 * @returns {string}
 */
function formatLoadTwice(url, visit, steps, errors) {
  return [
    url.split('/').slice(3).join('/') || '/',
    visit ? 'again' : 'first',
    steps.reduce((a, b) => a + b[1], 0),
    'ms',
    JSON.stringify(steps.map(x => x[1])),
    errors.length ? 'ERRORS ' + errors.join(' | ') : '',
  ].join(' ');
}

// A page that loads itself again in the middle of a measurement ends it with "Execution context was destroyed", which names no cause: this
// says which build's page it was, where it went, and whether the graphics card had dropped its picture.
async function sayWhyLeft(page, whose) {
  const from = Date.now(),
    say = text => console.log(`the page of ${whose}, ${Math.round((Date.now() - from) / 1000)} s after it was opened, ${text}`);
  await page.exposeFunction('__pictureLost', () => say('lost its WebGL context'));
  await page.addInitScript(() => addEventListener('webglcontextlost', () => window.__pictureLost(), true));
  page.on('framenavigated', frame => frame === page.mainFrame() && say(`is at ${frame.url()}`));
}

/**
 * Two builds turn by turn at 3456 x 2234 (1728 x 1117 at 2x), High: each round runs the page's `perfTest()` on both and
 * prints its rows; at the end it prints the least ms of each view per build and their difference.
 *
 * @param {object} driver A page driver (page-driver.cjs).
 * @param {object} options
 * @param {string[]} options.bases This build's address, then the other's.
 * @param {number} [options.rounds=3] Rounds, each on both builds.
 */
async function runBuildAb(driver, { bases, rounds = 3 }) {
  // an address left out opens this build and fails on the other, a whole round later
  if (bases.length !== 2 || !bases.every(Boolean)) throw new Error(`runBuildAb compares two builds and was given ${JSON.stringify(bases)}`);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const best = [{}, {}];
  for (let r = 0; r < rounds; r++)
    for (let b = 0; b < 2; b++) {
      const ctx = await browser.newContext({ viewport: { width: 1728, height: 1117 }, deviceScaleFactor: 2 });
      await driver.applyStorage(ctx, { quality: 'high', 'quality-fit': 'high', muted: '1' });
      const page = await ctx.newPage();
      page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
      await sayWhyLeft(page, b ? 'base' : 'this');
      await driver.enter(page, bases[b] + '?v=' + Date.now(), { waitUntil: 'load', titledMs: 180000 });
      await page.waitForTimeout(2000);
      const rows = await page.evaluate(
        async d => (await window[d].perfTest()).map(x => [x.view, x.ms, window[d].state.quality]),
        driver.contract,
      );
      keepLeast(best[b], rows);
      console.log('round', r, b ? 'base' : 'this', rows.map(x => x[0] + ' ' + x[1]).join(' | '));
      await ctx.close();
    }
  for (const line of formatBuildAb(best)) console.log(line);
  await driver.closeBrowser(browser, 8000);
}

/**
 * Loads each address twice in one browser profile, so what the first visit kept is there for the second, and prints the
 * page's `loadTimes` steps for each visit with any errors.
 *
 * @param {object} driver A page driver (page-driver.cjs).
 * @param {string[]} urls The addresses to open.
 */
async function runLoadTwice(driver, urls) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  for (const url of urls)
    for (let i = 0; i < 2; i++) {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message.slice(0, 160)));
      page.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
      await page.goto(url);
      await page.waitForFunction(
        ([titleId, cls]) => !document.getElementById(titleId)?.hidden || document.body.classList.contains(cls),
        [driver.titleId, driver.crossingClass],
        { timeout: 180000 },
      );
      await page.waitForTimeout(1500); // let what was baked be kept
      const steps = await page.evaluate(d => window[d].loadTimes.map(x => [x[0], x[1]]), driver.contract);
      console.log(formatLoadTwice(url, i, steps, errors));
      await page.close();
    }
  await driver.closeBrowser(browser, 8000);
}

/**
 * The opening view at 3456 x 2234 on the graphics card, the hour held: after a warm-up, four `bench()` runs, one more with
 * its parts, and `stageTimes()`, printed as one JSON line.
 *
 * @param {object} driver A page driver (page-driver.cjs).
 * @param {object} [options]
 * @param {string} [options.quality='high'] The quality preset.
 * @param {number} [options.hour=0.715] The time of day held, as a fraction of the day.
 */
async function runOpeningBench(driver, { quality = 'high', hour = 0.715 } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1728, height: 1117 }, deviceScaleFactor: 2 });
  await driver.applyStorage(ctx, { quality });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.BASE + '?v=' + Date.now());
  await page.waitForTimeout(4000);
  const result = await page.evaluate(
    async ([d, h]) => {
      const app = window[d];
      app.holdQuality(true);
      app.env.flow = false;
      app.env.time = h;
      app.state.mode = 'inspect';
      const wait = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0; i < 25; i++) {
        await app.bench(3);
        await wait(80);
      }
      const runs = [];
      for (let i = 0; i < 4; i++) runs.push((await app.bench()).ms);
      return { quality: app.state.quality, runs, bench: await app.bench(), stages: await app.stageTimes() };
    },
    [driver.contract, hour],
  );
  console.log(JSON.stringify(result));
  await driver.closeBrowser(browser, 8000);
}

/**
 * Opens the page and touches nothing: does the title screen enter the world by itself? Prints the start button's text and
 * the page's mode four times over about seven seconds.
 *
 * @param {object} driver A page driver (page-driver.cjs).
 */
async function runTitleIdle(driver) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 } })).newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  await page.goto(driver.BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    ([titleId, cls]) => !document.getElementById(titleId)?.hidden || document.body.classList.contains(cls),
    [driver.titleId, driver.crossingClass],
    { timeout: 120000 },
  );
  for (const wait of [200, 2000, 2000, 2500]) {
    await page.waitForTimeout(wait);
    console.log(
      JSON.stringify(
        await page.evaluate(
          ([d, startId]) => [document.getElementById(startId).textContent, window[d].state.mode],
          [driver.contract, driver.startId],
        ),
      ),
    );
  }
  await driver.closeBrowser(browser, 8000);
}

module.exports = { keepLeast, formatBuildAb, formatLoadTwice, runBuildAb, runLoadTwice, runOpeningBench, runTitleIdle };
