/**
 * What takes long to make, made once for each thing it is asked of, however many ask: the skins of a kind, a carved block, a map.
 *
 * ```js
 * import { createOnceEach } from 'roamwright/runtime/workers/once-each.js';
 *
 * const skinsOf = createOnceEach(async kind => [kind, 'made in a worker']);
 * skinsOf('moth') === skinsOf('moth'); // true: one order, one promise
 * ```
 *
 * @level part
 * @need something slow made only once, whoever asks
 * @module
 */

/**
 * Keeps what a maker gives.
 *
 * @template T
 * @param {(asked: any) => T} make Makes it: called once for each thing asked for.
 * @returns {(asked: any) => T} Gives what was made. What is asked for is a word, or a row of plain values: two rows that hold the same are one.
 */
export function createOnceEach(make) {
  const made = new Map();
  return asked => {
    const key = typeof asked === 'string' ? asked : JSON.stringify(asked);
    if (!made.has(key)) made.set(key, make(asked));
    return made.get(key);
  };
}
