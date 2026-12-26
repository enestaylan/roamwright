/**
 * Runs a piece of work when the page has nothing better to do, and no later than it is told.
 *
 * ```js
 * whenIdle(() => console.log('the map is made ready, though nobody asked for it yet'), { timeout: 2000 });
 * ```
 *
 * @level matter
 * @need work that waits until the page has a moment to spare
 * @module
 */

/**
 * Runs `task` when the page has a moment to spare, or after `timeout` milliseconds at the latest. In a browser that cannot say
 * when it is idle, it runs after `otherwise` milliseconds.
 * @param {() => void} task
 * @param {{ timeout?: number, otherwise?: number, page?: object }} [options] `page`: the window asked (a test's stand-in).
 */
export function whenIdle(task, { timeout = 500, otherwise = 0, page = globalThis } = {}) {
  if (typeof page.requestIdleCallback === 'function') page.requestIdleCallback(() => task(), { timeout });
  else page.setTimeout(task, otherwise);
}
