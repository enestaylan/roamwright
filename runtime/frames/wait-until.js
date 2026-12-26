/**
 * Waits until something is so, looking now and then, and no longer than it is told.
 *
 * ```js
 * let isOpen = false;
 * setTimeout(() => (isOpen = true), 30);
 * await until(() => isOpen, { every: 10 }); // true, some 30 milliseconds on
 * await until(() => false, { every: 10, most: 50 }); // false: it never came
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need a tool or a journey that goes on once something else has happened
 * @module
 */

/**
 * @param {() => boolean} isSo Asked at once, and then every so often.
 * @param {{ every?: number, most?: number, wait?: (ms: number) => Promise<void> }} [options] Milliseconds between two looks (150), and all told
 *   (6000).
 * @returns {Promise<boolean>} Whether it was so in the end.
 */
export async function until(isSo, { every = 150, most = 6000, wait = ms => new Promise(done => setTimeout(done, ms)) } = {}) {
  for (let waited = 0; waited < most; waited += every) {
    if (isSo()) return true;
    await wait(every);
  }
  return isSo();
}
