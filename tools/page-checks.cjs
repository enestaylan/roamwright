// What the checks of a world's own pages share (graph-check.cjs, wiki-check.cjs, search-check.cjs): a page at a desk's or a phone's size, the
// faults found on the way, stills, a report beside them, and the frames the page shows while something moves.
//
//   const check = await openCheck(driver, { name: 'graph-check', prefix: 'desk' });
//   if (!(await check.page.$('#p-graph'))) check.fail('no graph');
//   return check.end();       // writes desk-graph-check.json; whether nothing failed
'use strict';
const files = require('fs');
const path = require('path');

const PHONE_SCREEN = { width: 932, height: 430, deviceScaleFactor: 3 };

/**
 * Opens a page to check, and keeps what is found.
 *
 * @param {object} driver The page driver (page-driver.cjs).
 * @param {object} options
 * @param {string} options.name The tool's, for its report.
 * @param {boolean} [options.phone=false] A phone's size, held sideways, with touch.
 * @param {number} [options.width=1440] The width of a desk's page; it is as high as a wide screen.
 * @param {string} [options.prefix] What the files begin with: `phone` or `desk`.
 * @returns {Promise<{ browser: object, page: object, prefix: string, report: object, fail: (why: string) => void,
 *   still: (name: string, of?: object) => Promise<void>, end: () => Promise<boolean> }>} `still` takes the page or a part `of` it.
 */
async function openCheck(driver, { name, phone = false, width = 1440, prefix = phone ? 'phone' : 'desk' }) {
  files.mkdirSync(driver.OUT, { recursive: true });
  const screen = phone ? PHONE_SCREEN : { width, height: Math.round(width * 0.5625), deviceScaleFactor: 2 },
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    { deviceScaleFactor, ...viewport } = screen,
    context = await browser.newContext({ viewport, deviceScaleFactor, hasTouch: phone }),
    page = await context.newPage(),
    report = { prefix, screen, failures: [] };
  return {
    browser,
    page,
    prefix,
    report,
    fail(why) {
      report.failures.push(why);
      console.log(`FAIL ${why}`);
    },
    async still(still, of = page) {
      await of.screenshot({ path: path.join(driver.OUT, `${prefix}-${still}.jpg`), type: 'jpeg', quality: 85 });
    },
    async end() {
      await context.close();
      await driver.closeBrowser(browser);
      const file = path.join(driver.OUT, `${prefix}-${name}.json`);
      files.writeFileSync(file, JSON.stringify(report, null, 2));
      console.log(`${report.failures.length ? `${report.failures.length} failures` : 'all passed'}; written ${file}`);
      return !report.failures.length;
    },
  };
}

// Runs in the page: notes when each frame is shown while something answers `during`, or all of them.
function noteFrames(during) {
  const seen = (window.checkedFrames = { at: [], on: true });
  const tick = now => {
    if (!during || document.querySelector(during)) seen.at.push(now);
    if (seen.on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Notes when each frame of the page is shown, until {@link stopFrames}. */
const startFrames = page => page.evaluate(noteFrames);

/** The same from the first moment of every page opened from here on, while an element answers `during`: for what is done before a tool could ask. */
const framesFromStart = (page, during) => page.addInitScript(noteFrames, during);

/** Ends {@link startFrames} and gives {@link frameSummary} of it. */
const stopFrames = async page =>
  frameSummary(
    await page.evaluate(() => {
      window.checkedFrames.on = false;
      return window.checkedFrames.at;
    }),
  );

/**
 * Moments of frames, in milliseconds, as what a reader asks of them.
 *
 * @param {number[]} at
 * @returns {{ frames: number, ms: number, fps: number, p50: number, p95: number, worst: number, over20: number }} The gaps between
 *   them: their middle, the one 95 in 100 stay under, the longest, and how many took over 20 ms.
 */
function frameSummary(at) {
  const gaps = at.slice(1).map((time, i) => time - at[i]),
    sorted = [...gaps].sort((a, b) => a - b),
    part = p => +(sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0).toFixed(1),
    ms = at.length > 1 ? at.at(-1) - at[0] : 0;
  return {
    frames: gaps.length,
    ms: Math.round(ms),
    fps: ms ? +((gaps.length * 1000) / ms).toFixed(1) : 0,
    p50: part(0.5),
    p95: part(0.95),
    worst: part(1),
    over20: gaps.filter(gap => gap > 20).length,
  };
}

/** The text of every element of the page that answers a selector, each on one line. */
const textsOf = (page, selector) =>
  page.evaluate(of => [...document.querySelectorAll(of)].map(el => el.textContent.replace(/\s+/g, ' ').trim()), selector);

/** Whether an element comes in time. */
const comes = (page, selector, timeout) =>
  page.waitForSelector(selector, { timeout }).then(
    () => true,
    () => false,
  );

/**
 * Seeks a name in the graph (runtime/graph/graph-page.js) and gives the button of its node, or nothing.
 *
 * @param {object} page
 * @param {string} name
 * @param {string} [kind] Only a node of this kind, as its button says it.
 */
async function findNode(page, name, kind = '') {
  await page.fill('.rwg-find input', name);
  return page
    .waitForFunction(
      ([want, sort]) =>
        [...document.querySelectorAll('.rwg-results:not([hidden]) button[data-node]')].find(
          button =>
            button.querySelector('b')?.textContent.trim() === want && (!sort || button.querySelector('small')?.textContent.trim() === sort),
        ),
      [name, kind],
      { timeout: 10000 },
    )
    .then(
      handle => handle.asElement(),
      () => null,
    );
}

module.exports = { comes, findNode, frameSummary, framesFromStart, openCheck, startFrames, stopFrames, textsOf };
