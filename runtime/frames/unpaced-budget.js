/**
 * The budget of a world that paces nothing: every step runs at once (frame-budget.js is the one that spreads them over frames).
 *
 * @level matter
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
