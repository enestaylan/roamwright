/**
 * Per-renderer WebGL2 fence and timer queries for measuring frame cost.
 *
 * ```js
 * const { cardDone } = createGpuTiming(renderer);
 * await cardDone();
 * ```
 *
 * @level matter
 * @need how long the graphics card works on a frame
 * @module
 */

import { createNextTask } from './next-task.js';

/**
 * Measures what the graphics card is busy with, for one renderer.
 *
 * @param {{ getContext: () => WebGLRenderingContext }} renderer The renderer whose context is asked.
 * @returns {{ cardBlocks: () => boolean, cardDone: (giveUpMs?: number) => Promise<object>, cardWork: () => (number|null), timeCard: () => (() => void)|null }}
 */
export function createGpuTiming(renderer) {
  const NANOSECONDS_IN_MS = 1e6;
  const GIVE_UP_MS = 400; // a fence not passed by then is not waited for (a page in the background, a lost context)
  const ASK_AGAIN_MS = 2000; // after a wait was given up on a page that is being shown, how long before a fence is waited for again
  const nextTask = createNextTask();

  // A fence not passed in the usual time on a page that is being shown: frames are then timed by a synchronous pixel read
  // until a fence passes again (one can be held up by a frame of the world's own, a set's shaders still being built).
  let blocks = false,
    fencesOut = 0, // fenced waits not answered yet
    askAgainAt = 0; // no fence goes out again on a shown page before this time (performance.now())
  const _pixel = new Uint8Array(4);
  /** True while frames are timed by pixel reads: a fence was given up on a page that is being shown, and none has passed since. */
  const cardBlocks = () => blocks;
  // Resolves once the card has drawn everything handed to it before this call, with when that was seen (performance.now()),
  // whether it was already so the first time it was asked (the card was not behind), and whether the wait was given up:
  // after `giveUpMs` (400 ms unless asked). A caller that must not go on with work still queued on the card (a world shown
  // while the driver is still building what start-up handed it) asks for a longer wait.
  //
  // While the card is blocked (see `cardBlocks`) a usual wait answers at once by a synchronous pixel read, which drains the
  // card and holds the thread until it is drained. After ASK_AGAIN_MS the next usual wait on a page that is being shown is
  // fenced instead: passed, and the reads end; given up, and they go on until the next try. While that fence is out, the
  // calls that come in still read pixels, so the card is not asked twice over one slow frame.
  function cardDone(giveUpMs = GIVE_UP_MS) {
    const gl = renderer.getContext();
    // Whether this is the wait that asks again: no fence is out, the time has come, it is a usual wait, and the page is shown.
    const asksAgain = fencesOut === 0 && performance.now() >= askAgainAt && giveUpMs <= GIVE_UP_MS && !globalThis.document?.hidden;
    if (blocks && !asksAgain) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, _pixel);
      return Promise.resolve({ at: performance.now(), prompt: false, gaveUp: false });
    }
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
      since = performance.now();
    let asked = 0;
    // A retry that cannot even make a fence has not passed one: keep the reads, and leave the next retry for the cooldown.
    if (!fence) {
      if (blocks) askAgainAt = since + ASK_AGAIN_MS;
      return Promise.resolve({ at: since, prompt: false, gaveUp: true });
    }
    gl.flush();
    fencesOut++;
    return new Promise(resolve => {
      const ask = () => {
        const at = performance.now(),
          status = gl.clientWaitSync(fence, 0, 0),
          waiting = status === gl.TIMEOUT_EXPIRED;
        if (waiting && at - since < giveUpMs) {
          asked++;
          // A queued GPU frame can take tens of milliseconds. Leave the page thread
          // free between observations. The channel resets nested timer clamping.
          setTimeout(() => nextTask(ask), 1);
          return;
        }
        gl.deleteSync(fence);
        fencesOut--;
        const gaveUp = waiting || status === gl.WAIT_FAILED;
        // not passed in the usual time on a page that is being shown: from here on the card is asked by pixel reads (a longer
        // wait asked for may simply have been given more than that to draw)
        if (waiting && giveUpMs <= GIVE_UP_MS && !globalThis.document?.hidden) blocks = true;
        else if (!gaveUp) blocks = false;
        if (blocks && gaveUp) askAgainAt = at + ASK_AGAIN_MS;
        resolve({ at, prompt: asked === 0, gaveUp });
      };
      nextTask(ask);
    });
  }

  // How long the card itself works on a frame, measured by the card (a timer query) where the browser offers one: Chrome on
  // a desktop does. timeCard() is called before a frame is handed over and returns the function to call after it, or null
  // when no measurement can begin (no such query here, or the last one has not been answered yet); cardWork() gives the last
  // answer in milliseconds, or null if there has been none.
  let timer; // the extension, once asked for (null where there is none)
  let pendingQuery = null, // the query waiting for its answer
    work = null;
  function timeCard() {
    const gl = renderer.getContext();
    if (timer === undefined) timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!timer) return null;
    if (pendingQuery) {
      if (!gl.getQueryParameter(pendingQuery, gl.QUERY_RESULT_AVAILABLE)) return null;
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) work = gl.getQueryParameter(pendingQuery, gl.QUERY_RESULT) / NANOSECONDS_IN_MS;
      gl.deleteQuery(pendingQuery);
      pendingQuery = null;
    }
    const query = gl.createQuery();
    if (!query) return null;
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    return () => {
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      pendingQuery = query;
    };
  }
  const cardWork = () => work;
  return { cardBlocks, cardDone, cardWork, timeCard };
}
