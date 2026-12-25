'use strict';

/**
 * Opens a page that draws one thing by itself and says so with `window.done`, and waits for that.
 * @module
 */

/**
 * Waits until the page is drawn. Its first error, or a script it is not given, ends the wait at once: such a page never says that
 * it is done, and the whole time allowed would run out.
 * @param {import('playwright-core').Page} page
 * @param {string} url
 * @param {number} timeout How long the page may take to load, and then to draw, in ms.
 */
exports.openDone = async (page, url, timeout) => {
  const { promise: broke, reject: ends } = Promise.withResolvers();
  const onError = error => ends(new Error(`the page broke: ${error.message}`));
  const onAnswer = answer => {
    if (answer.status() >= 400 && answer.request().resourceType() === 'script')
      ends(new Error(`the page lacks a script: ${answer.status()} ${answer.url()}`));
  };
  page.on('pageerror', onError);
  page.on('response', onAnswer);
  const drawn = page.goto(url, { timeout }).then(() => page.waitForFunction(() => window.done, null, { timeout }));
  drawn.catch(() => {}); // what is left of it when the page broke first
  try {
    await Promise.race([broke, drawn]);
  } finally {
    page.off('pageerror', onError);
    page.off('response', onAnswer);
  }
};
