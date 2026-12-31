/**
 * One budget of a frame's time for many long jobs at once: rooms that are furnished, houses that go up. Each job by itself holds a frame for a few milliseconds and waits
 * for the next; thirty of them side by side would hold it for thirty times as long. Here they take turns, and the one that began first goes on first, so that things come
 * whole one after another rather than all of them at the very end.
 *
 * ```js
 * const turns = createSharedTurns();
 * async function furnish(room) {
 *   const nextTurn = turns.join(); // this job's own place in the row
 *   for (const thing of room.things) {
 *     await nextTurn();
 *     thing.stands = true;
 *   }
 * }
 * await Promise.all([{ things: [{}, {}] }, { things: [{}] }].map(furnish));
 * ```
 *
 * @level matter
 * @need many long jobs at once that together may not hold a frame
 * @module
 */
import { pageShare } from './frame-share.js';
import { nextFrameOrTurn } from './frame-yield.js';
import { createNextTask } from './next-task.js';

const BUDGET_MS = 6; // of a frame's sixteen, for all of them together

/**
 * Makes the row they wait in.
 *
 * @param {object} [o]
 * @param {number} [o.budgetMs=6] For how long of a frame another job is let on; the last one let on ends its own piece.
 * @param {() => Promise<void>} [o.wait] Waits for the next frame that has room (frame-share.js).
 * @param {() => boolean} [o.isAwaited] Whether somebody waits for them right now: they go on in every frame then, whatever else it held.
 * @param {() => number} [o.now] A clock, milliseconds.
 * @returns {{ join: () => () => Promise<void> }} `join` gives a job its place: a function that waits for its next turn, to be called between two of its pieces.
 */
export function createSharedTurns({
  budgetMs = BUDGET_MS,
  wait = pageShare.turn,
  isAwaited = () => false,
  now = () => performance.now(),
} = {}) {
  const waiting = [],
    nextTask = createNextTask(),
    pieceDone = () => new Promise(resolve => nextTask(resolve)); // what a turn has let on runs before the next task does
  let places = 0,
    isRunning = false;
  async function run() {
    isRunning = true;
    let last = now();
    while (waiting.length) {
      await (isAwaited() ? nextFrameOrTurn() : wait());
      const began = now(),
        most = isAwaited() ? Math.max(budgetMs, (began - last) / 4) : pageShare.left(budgetMs); // (a slow device has fewer frames to do it in)
      last = began;
      do {
        const first = waiting.reduce((least, job) => (job.place < least.place ? job : least));
        waiting.splice(waiting.indexOf(first), 1);
        first.goOn();
        await pieceDone();
      } while (waiting.length && now() - began < most);
      pageShare.took(now() - began);
    }
    isRunning = false;
  }
  return {
    join() {
      const place = places++;
      return () =>
        new Promise(goOn => {
          waiting.push({ place, goOn });
          if (!isRunning) run();
        });
    },
  };
}
