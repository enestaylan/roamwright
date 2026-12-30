/**
 * What of a frame may go to work nobody waits for, once for the whole page: rooms being furnished, long work in steps, kerbs laid ahead, people who settle in a house. Each keeps to
 * a few milliseconds by itself; all in the same frame they would hold it for many times that. Here the first takes what it needs, and the others what that leaves or the next frame.
 *
 * ```js
 * const share = createFrameShare();
 * share.shareOut(); // once the page is seen: until then nobody notices a long frame, and all go on at once
 * const things = [{}, {}],
 *   began = performance.now(),
 *   until = began + share.left(6); // no milliseconds at all where others had them
 * while (things.length && performance.now() < until) things.pop();
 * share.took(performance.now() - began);
 * ```
 *
 * @level matter
 * @need many kinds of work in the background that together never hold a frame
 * @module
 */
import { nextFrameOrTurn } from './frame-yield.js';

const MOST = 6, // milliseconds of a frame for all of them together,
  LEAST = 1.5, //   and where frames come late
  LATE = 1.5, // how much longer than usual a frame is that came late
  PASSED = 3; // frames after which whoever was left out goes on all the same

/**
 * @param {object} [o]
 * @param {() => number | null} [o.frame] What tells one frame from the next: when it began, milliseconds; null where nothing is drawn.
 * @param {() => Promise<void>} [o.wait] Waits for the next frame.
 * @returns {{ shareOut: () => void, left: (most?: number) => number, took: (ms: number) => void, turn: () => Promise<void> }} `left` how many milliseconds of this frame are
 *   left for one who would take `most`; `took` tells how many it was; `turn` waits for a frame that has room, three at the most.
 */
export function createFrameShare({ frame = () => globalThis.document?.timeline?.currentTime ?? null, wait = nextFrameOrTurn } = {}) {
  let isShared = false,
    at = null,
    usual = Infinity,
    allowance = MOST,
    spent = 0;
  // A frame that came late leaves less to the next: what holds them is then not made worse.
  function look() {
    const now = frame();
    if (now === at) return;
    const long = now - at;
    if (at !== null && long > 0) {
      usual = Math.min(usual * 1.01, long);
      allowance = long > usual * LATE ? Math.max(LEAST, allowance / 2) : Math.min(MOST, allowance + MOST / 8);
    }
    at = now;
    spent = 0;
  }
  function left(most = MOST) {
    if (!isShared || frame() === null) return most;
    look();
    return Math.max(0, Math.min(most, allowance - spent));
  }
  return {
    shareOut: () => (isShared = true),
    left,
    took(ms) {
      if (!isShared) return;
      look();
      spent += ms;
    },
    async turn() {
      for (let i = 0; i <= PASSED; i++) {
        await wait();
        if (left() > 0) return;
      }
    },
  };
}

/** What all modules of the engine ask, so that rooms, crowds and land do not each take a frame for themselves; `createWorld` calls its `shareOut` with the first picture. */
export const pageShare = createFrameShare();
