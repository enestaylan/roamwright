/**
 * What is built ahead of need: a few milliseconds a frame while the visitor is still on the way, made ready to be drawn once it stands, and finished at
 * once if he is there first. It is told as a generator that yields between its slices.
 *
 * ```js
 * import { stepsAhead } from 'roamwright/runtime/frames/steps-ahead.js';
 *
 * function* build() { for (const part of ['walls', 'nests']) { raise(part); yield; } }
 * const raise = part => part,
 *   ahead = stepsAhead(build(), { prepare: async signal => {} });
 * ahead.step(); // each frame, as he comes nearer
 * ahead.finish(); // he is there
 * ```
 *
 * @level part
 * @need something large that is built bit by bit as the visitor nears, and must stand when he arrives
 * @module
 */

/**
 * Takes a building in hand.
 *
 * @param {Iterator} steps The work.
 * @param {object} [told]
 * @param {(slice: () => void) => () => unknown} [told.task] The world's own frame budget (`createDetailBudget().task`), by which `step` works or waits.
 * @param {(signal: AbortSignal) => Promise<void>} [told.prepare] Makes what was built ready to be drawn: its shaders, its buffers. It is told to stop,
 *   by its signal, if the thing has to stand now.
 * @returns {{ step: Function, stepNow: Function, built: () => boolean, ready: () => Promise<void> | null,
 *   between: (breathe: () => Promise<void>) => Promise<void>, finish: Function }} `step` builds one slice if
 *   there is time in the frame, `stepNow` one whatever the time; `ready` settles when it can be drawn; `between` builds it a slice
 *   at a time with the caller's own breaths between, and waits for that; `finish` builds all that is left.
 */
export function stepsAhead(steps, { task = slice => slice, prepare = async () => {} } = {}) {
  let done = false,
    readied = null,
    stop = null;
  const slice = () => {
      if (!steps.next().done) return;
      done = true;
      stop = new AbortController();
      readied = prepare(stop.signal);
    },
    advance = task(slice);
  return {
    step: () => !done && advance(),
    stepNow: () => !done && (slice(), true),
    built: () => done,
    ready: () => readied,
    async between(breathe) {
      for (; !done; await breathe()) slice();
      await readied;
    },
    finish() {
      stop?.abort();
      while (!done && !steps.next().done);
      done = true;
    },
  };
}
