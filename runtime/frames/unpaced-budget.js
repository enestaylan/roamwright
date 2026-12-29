/**
 * The budget of a world that paces nothing: every step runs at once (frame-budget.js is the one that spreads them over frames).
 *
 * ```js
 * await unpaced.task();
 * ```
 *
 * @level matter
 * @need building work done all at once, for a test or a tool that shows no frames
 * @module
 */

/** A budget that runs every step at once, for a world that paces nothing. */
export const unpaced = {
  task: step =>
    function runAtOnce(...args) {
      step.apply(this, args);
      return true;
    },
};
