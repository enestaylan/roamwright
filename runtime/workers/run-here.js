/**
 * Work that a pool of workers would do, done on the page.
 *
 * ```js
 * const squares = await runHere('squares', () => [1, 2, 3], () => [1, 4, 9]);
 * ```
 *
 * @level matter
 * @need a builder that asks a pool of workers and still runs where there is none
 * @module
 */

/**
 * Runs the work on the page, where no pool of workers is given.
 *
 * @param {string} job What a pool would call it.
 * @param {() => object} inputOf What a pool would be sent.
 * @param {() => T} here The work itself.
 * @returns {Promise<T>}
 * @template T
 */
export const runHere = (job, inputOf, here) => Promise.resolve().then(here);
