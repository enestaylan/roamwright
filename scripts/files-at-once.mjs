/**
 * How many test files may run side by side on a host that others use too.
 * @module
 */
/**
 * How many test files run side by side: the cores the host's load leaves, never all of them, so that two suites and the work
 * beside them do not each fill the host; and never under a third of the cores, or two thirds for a run somebody waits for.
 *
 * @param {number} cores
 * @param {number} load The one-minute load average.
 * @param {boolean} [urgent]
 * @returns {number}
 */
export function filesAtOnce(cores, load, urgent = false) {
  const least = Math.ceil((cores * (urgent ? 2 : 1)) / 3);
  return Math.max(1, Math.min(cores - 1, Math.max(least, Math.round(cores - load))));
}
