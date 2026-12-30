// Pages that a tool opens to look at, and not to measure: they build their world with few of the computer's cores, so that other runs on it go on.
// The page reads the word in runtime/device/device.js (`coresToUse`). A visitor's page and a measured one are told nothing and take all.
//   ROAMWRIGHT_CORES=few node tools/tool.cjs ...     # page-driver.cjs reads it for every tool, and remote-runner.sh sets it for a look; a number, or `all`
'use strict';
const os = require('os');

/** How many cores a look may take of `all`: three of ten, four of fifteen, and never fewer than two, a page and one worker. */
const fewOf = (all = os.cpus().length) => Math.max(2, Math.floor(all * 0.3));

/** The cores a word names: `few`, a number, or null for as many as there are (`all`, or nothing said). */
const coresOf = (word, all) => (word === 'few' ? fewOf(all) : Number(word) >= 1 ? Math.floor(Number(word)) : null);

/** Tells a context or a page how many cores it may work with, before its scripts run. */
const tellCores = (opened, cores) =>
  opened.addInitScript(most => {
    globalThis.roamwrightCores = most;
  }, cores);

/**
 * Has every page of a browser build with that many cores.
 *
 * @template T
 * @param {T} browser Playwright's.
 * @param {number | null} [cores] `fewOf()` unless given; null leaves the browser as it is.
 * @returns {T} The same browser.
 */
function withFewCores(browser, cores = fewOf()) {
  if (cores === null) return browser;
  for (const name of ['newContext', 'newPage']) {
    const open = browser[name].bind(browser);
    browser[name] = async (...asked) => {
      const opened = await open(...asked);
      await tellCores(opened, cores);
      return opened;
    };
  }
  return browser;
}

module.exports = { coresOf, fewOf, tellCores, withFewCores };
