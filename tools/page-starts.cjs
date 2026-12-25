'use strict';

/**
 * Tells a page that does not start from a machine that is slow.
 * @module
 */

// A page that throws as it loads never starts. Every wait for it would run out, and a wait that ran out looks like a busy machine:
// so the page is closed, which ends the wait, and the log says what was thrown and by whose page.
const STARTS_MS = 30000; // from the error on; a page that starts all the same has its debug object long before

/**
 * Watches every page a browser opens, and closes one that threw as it loaded and never started.
 * @param {{ launch: Function }} chromium Every page of the browsers it launches is watched.
 * @param {string} debug The debug object a page has once it started.
 * @param {string} [base2] The address of the build it is compared with.
 * @param {number} [waitMs=STARTS_MS]
 * @returns {string[]} The addresses that did not start, as they are found.
 */
exports.tellNoStart = (chromium, debug, base2, waitMs = STARTS_MS) => {
  const launch = chromium.launch.bind(chromium),
    notStarted = [];
  const watch = page =>
    page.once('pageerror', error => {
      setTimeout(async () => {
        const started = await page.evaluate(name => !!window[name], debug).catch(() => true); // closed or gone on: nothing to say
        if (started) return;
        const whose = base2 && page.url().startsWith(base2) ? 'the page it is compared with' : 'the page';
        console.log(`PAGE ERROR ${whose} does not start: ${error.message.slice(0, 300)} (${page.url()})`);
        notStarted.push(page.url());
        await page.close().catch(() => {});
      }, waitMs).unref();
    });
  chromium.launch = async (...options) => {
    const browser = await launch(...options),
      newContext = browser.newContext.bind(browser),
      newPage = browser.newPage.bind(browser);
    browser.newContext = async (...o) => {
      const context = await newContext(...o);
      context.on('page', watch);
      return context;
    };
    browser.newPage = async (...o) => {
      const page = await newPage(...o);
      watch(page);
      return page;
    };
    return browser;
  };
  return notStarted;
};
