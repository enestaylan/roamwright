/**
 * A long arrival told as a list: what is raised one after another, each waited for before the next begins, while what was put to the workers goes on
 * beside it.
 *
 * ```js
 * import { inTurn } from 'roamwright/runtime/loading/in-turn.js';
 *
 * const coming = {},
 *   raise = inTurn([
 *     () => 'the ground',
 *     () => void (coming.woods = Promise.resolve('the woods')), // begun, and not waited for
 *     () => 'the town',
 *     () => coming.woods, // now it is
 *   ]);
 * await raise();
 * ```
 *
 * @level part
 * @need a land or a place raised in a fixed order, part of it by workers
 * @module
 */

/**
 * Makes one step of many.
 *
 * @param {(() => unknown)[]} steps
 * @returns {() => Promise<void>} Runs them in their order, each after the last has settled; it fails with the first that does.
 */
export const inTurn = steps => async () => {
  for (const step of steps) await step();
};
