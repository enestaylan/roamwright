/**
 * Says what is wrong with the figures of a world's quality levels: whether the highest, which holds nothing back, really has every figure
 * and none at less than the level below it, and whether anything but the visitor's hand could take it.
 *
 * ```js
 * import assert from 'node:assert/strict';
 * import { levelFaults } from 'roamwright/runtime/device/level-faults.js';
 *
 * const levels = { high: { trees: 75, shadowEvery: 2 }, ultra: { trees: 400, shadowEvery: 1 } };
 * assert.deepEqual(levelFaults({ levels, fuller: { trees: 'more', shadowEvery: 'less' }, automatic: ['low', 'medium', 'high'] }), []);
 * ```
 *
 * @level part
 * @need a check that the highest quality level holds nothing back
 * @module
 */
import { BY_HAND, LEVELS } from './quality-store.js';

/** Of two values of a figure, whether the first shows at least as much as the second, by what more of it means. */
const SHOWS_AS_MUCH = Object.freeze({
  more: (one, other) => one >= other,
  less: (one, other) => one <= other,
  on: (one, other) => !!one || !other,
  off: (one, other) => !one || !!other,
  any: () => true, // a choice between two that show the same
});

/**
 * Every fault of a set of levels, one line each; none where all is well. A test of the world asks for an empty list, so that whoever adds a
 * figure to a level, or a saving, is told at once that the level that holds nothing back has no word on it.
 *
 * @param {object} options
 * @param {Record<string, object>} options.levels The figures of each level by its name, as written: the by-hand level's not laid over another's,
 *   or a figure it lacks would not be seen.
 * @param {Record<string, 'more' | 'less' | 'on' | 'off' | 'any' | ((one: any, other: any) => boolean)>} options.fuller For each figure what
 *   shows more: a greater number, a smaller one, its being there or not, or a function that says whether its first value shows at least as
 *   much as its second.
 * @param {string} [options.full] The level that holds nothing back.
 * @param {string} [options.below] The highest level a page may take by itself.
 * @param {readonly string[]} [options.automatic=[]] Every level a page may take by itself: a ladder's names, a guess, what a store gives back.
 * @returns {string[]}
 */
export function levelFaults({ levels, fuller, full = BY_HAND.at(-1), below = LEVELS.at(-1), automatic = [] }) {
  const faults = [],
    most = levels[full] ?? {},
    high = levels[below] ?? {};
  for (const figure of new Set(Object.values(levels).flatMap(Object.keys))) {
    const rule = fuller[figure],
      showsAsMuch = typeof rule === 'function' ? rule : SHOWS_AS_MUCH[rule];
    if (!showsAsMuch) faults.push(`${figure}: nothing says which way of it shows more`);
    if (!Object.hasOwn(most, figure)) faults.push(`${figure}: ${full} has no figure for it`);
    else if (showsAsMuch && Object.hasOwn(high, figure) && !showsAsMuch(most[figure], high[figure]))
      faults.push(`${figure}: ${full} shows less (${JSON.stringify(most[figure])}) than ${below} (${JSON.stringify(high[figure])})`);
  }
  for (const figure of Object.keys(fuller))
    if (!Object.values(levels).some(level => Object.hasOwn(level, figure))) faults.push(`${figure}: no level has it any more`);
  if (automatic.includes(full)) faults.push(`${full}: a page may take it by itself`);
  return faults;
}
