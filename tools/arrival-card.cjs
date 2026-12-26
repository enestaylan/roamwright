// Follows the card that names a place, from the moment the world is entered by a button of the title: whether it comes up with the
// land, and stays until it can be read.
'use strict';
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

/**
 * Enters the world and reads the card at even steps.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.button] The id of the title's button, the driver's own when left out.
 * @param {number} [options.seconds=9] How long the card is followed.
 * @param {number} [options.every=0.25] Seconds from one look at it to the next.
 * @returns {Promise<{ land: string, path: string, seen: string[] }>} Where the visitor came down, the page's address, and the card's name
 *   at each look, `-` while it is hidden.
 */
async function followArrivalCard(driver, { button, seconds = 9, every = 0.25 } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const { page } = await driver.openWorld(browser, { viewport: { width: 1280, height: 800 }, storage: {}, button }),
      seen = [];
    for (let i = 0; i < Math.round(seconds / every); i++) {
      seen.push(
        await page.evaluate(({ shown, name }) => (document.querySelector(shown) ? document.querySelector(name).textContent : '-'), {
          shown: INFO_CARD_PARTS.shown,
          name: INFO_CARD_PARTS.name,
        }),
      );
      await page.waitForTimeout(every * 1000);
    }
    const [land, path] = await page.evaluate(contract => [window[contract].space.id, location.pathname], driver.contract);
    console.log(JSON.stringify({ land, path, seen: seen.join(',') }));
    return { land, path, seen };
  } finally {
    await driver.closeBrowser(browser);
  }
}

module.exports = { followArrivalCard };
