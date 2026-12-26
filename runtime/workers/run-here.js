/**
 * Work that a pool of workers would do, done on the page.
 *
 * @level matter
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
