/**
 * Runs the named steps of a long job in turn, the loading bar saying which one runs.
 *
 * ```js
 * const steps = [['Raising the hills', () => {}], ['Building the town', () => {}]];
 * await runLoadingSteps(steps, { progress: (step, words) => {}, drawn: async () => {} });
 * ```
 *
 * @level page
 * @need a loading bar that says what is being made now
 * @module
 */

/**
 * @param {Array<[string, () => any]>} steps Each step's words for the bar, and its work.
 * @param {object} options
 * @param {(step: number, steps: number, text: string) => void} options.progress Shows step `step`, counted from 1, on the bar.
 * @param {() => Promise<any>} options.drawn Resolves once the bar has been drawn: a step can hold the page for a while, so none
 *   begins before its words are seen.
 * @param {number} [options.count] How many steps the bar counts, when more follow these.
 * @param {(index: number) => void} [options.onBegin] Before a step's work.
 * @param {(index: number, text: string, milliseconds: number) => void} [options.onEnd] After it, with the time it took.
 * @param {() => number} [options.now] Clock in milliseconds.
 * @returns {Promise<void>} Rejects with the first step that fails; those after it do not run.
 */
export async function runLoadingSteps(
  steps,
  { progress, drawn, count = steps.length, onBegin = null, onEnd = null, now = () => performance.now() },
) {
  for (let i = 0; i < steps.length; i++) {
    const [text, work] = steps[i];
    progress(i + 1, count, text);
    await drawn();
    const began = now();
    onBegin?.(i);
    await work();
    onEnd?.(i, text, Math.round(now() - began));
  }
}
