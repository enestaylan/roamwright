/**
 * Arriving in a place behind a dark curtain: everything the first view needs is built and drawn once before the curtain lifts, spread
 * over frames so that none of them holds the page.
 *
 * ```js
 * await stageArrival({
 *   prepare: [() => console.log('the near houses'), () => console.log('the ground in full')],
 *   place: () => console.log('the visitor stands there'),
 *   settleFrames: 2,
 *   yieldFrame: async () => {},
 * }); // now the curtain may lift
 * ```
 *
 * @level page
 * @need an arrival whose first view is whole when the dark lifts
 * @module
 */

import { nextFrame } from '../frames/frame-yield.js';

/**
 * Stages a veiled (dark-curtain) arrival across frames so no single frame holds the main thread and the
 * first revealed frame is complete with no pop-in:
 * 1. Runs each preparation step sequentially (e.g. near-detail builds, frame-paced terrain refinement),
 *    yielding a frame between steps so work never stacks onto one refresh.
 * 2. Places the viewer and updates destination switches via `place()`.
 * 3. Yields `settleFrames` rendered frames while the veil remains opaque (and up to `maxSettleFrames`
 *    while `isBusy()` reports pending first-use shader initializations or uploads) before returning
 *    so the caller can lift the veil.
 *
 * Worker-safe (no `three` or DOM imports; pass `yieldFrame` in tests).
 *
 * @param {object} options
 * @param {Array<() => (void | Promise<void>)>} [options.prepare=[]] Sequential preparation steps run while hidden.
 * @param {() => (void | Promise<void>)} [options.place] Moves the camera/viewer and refreshes destination switches.
 * @param {number} [options.settleFrames=2] Minimum frames rendered behind the opaque veil after `place()`.
 * @param {number} [options.maxSettleFrames=8] Maximum frames waited behind the opaque veil if `isBusy()` remains true
 *   or frame intervals remain above `steadyMs`.
 * @param {number} [options.steadyMs=0] When positive, keep settling (up to `maxSettleFrames`) until `steadyCount`
 *   consecutive non-busy frames finish within `steadyMs` milliseconds (lets first-reveal swapchains and ping-pong
 *   targets warm up before lifting an opaque curtain).
 * @param {number} [options.steadyCount=1] Number of consecutive frames at or below `steadyMs` required when `steadyMs > 0`.
 * @param {() => number} [options.now] Clock in milliseconds used to time settle frames when `steadyMs > 0`.
 * @param {() => boolean} [options.isBusy] Returns true while deferred first-use programs or uploads are still settling.
 * @param {(preparing: boolean) => void} [options.onPrepare] Called with `true` before `prepare` steps run behind the veil
 *   and `false` once they finish (e.g. so the host loop can skip rendering the hidden departure scene while sets build).
 * @param {(frameIndex: number) => void} [options.onSettleFrame] Called before each hidden settle frame (`0, 1, ...`) so callers
 *   can stagger heavy post-teleport passes (far shadow, sky occlusion, planar reflections) across separate frames.
 * @param {() => (void | Promise<void>)} [options.afterSettle] Optional hook run after the hidden settle frames finish
 *   (e.g. awaiting a GPU fence so newly compiled pipelines drain before lifting the veil), followed by one clean frame yield.
 * @param {() => void} [options.onDone] Guaranteed cleanup callback run when staging finishes or fails.
 * @param {() => Promise<void>} [options.yieldFrame=nextFrame] Waits for the next animation frame.
 * @returns {Promise<{ settledFrames: number }>} Number of settle frames yielded after `place()`.
 */
export async function stageArrival({
  prepare = [],
  place = null,
  settleFrames = 2,
  maxSettleFrames = 8,
  steadyMs = 0,
  steadyCount = 1,
  now = () => performance.now(),
  isBusy = () => false,
  onPrepare = null,
  onSettleFrame = null,
  afterSettle = null,
  onDone = null,
  yieldFrame = nextFrame,
} = {}) {
  let preparing = false;
  try {
    if (prepare.length) {
      preparing = true;
      onPrepare?.(true);
    }
    for (let i = 0; i < prepare.length; i++) {
      const step = prepare[i];
      if (!step) continue;
      await step();
      await yieldFrame();
    }
    if (preparing) {
      preparing = false;
      onPrepare?.(false);
    }
    if (place) await place();
    const minFrames = Math.max(0, settleFrames | 0);
    const limit = Math.max(minFrames, maxSettleFrames | 0);
    const targetSteady = steadyMs > 0 ? Math.max(1, steadyCount | 0) : 0;
    let settledFrames = 0,
      steadyStreak = 0;
    while (settledFrames < minFrames || (settledFrames < limit && (isBusy() || steadyStreak < targetSteady))) {
      onSettleFrame?.(settledFrames);
      const t0 = targetSteady ? now() : 0;
      await yieldFrame();
      settledFrames++;
      if (targetSteady) {
        const dt = now() - t0;
        steadyStreak = !isBusy() && dt <= steadyMs ? steadyStreak + 1 : 0;
      }
    }
    if (afterSettle) {
      await afterSettle();
      await yieldFrame();
    }
    return { settledFrames };
  } finally {
    if (preparing) onPrepare?.(false);
    onDone?.();
  }
}

const SETTLE_FRAMES = 7; // the least frames drawn behind the curtain
const MOST_SETTLE_FRAMES = 90; // and the most, while programs or pipelines are still being made
const PASS_FRAMES = 4; // the first of them each draw one heavy pass: far shadow, sky, reflections, near shadow
const WARM_ON = 2; // the frame on which what the place shows is known, and its pipelines are asked for
const WHOLE_FRAMES = 3; // frames drawn once the pipelines are made: the near shadow, then two of the whole view

/**
 * Makes a function that sets the viewer down in another place behind the dark and draws the place there until it is whole:
 * far shadow, sky, reflections and lights' shadows each on a frame of its own, then the place's pipelines one at a time, then
 * whole frames, so that nothing is built in the frame that lifts the dark.
 *
 * @param {object} options
 * @param {{ arrivalFrame: number }} options.page `arrivalFrame` says what a frame draws: -1 everything as usual, -2 nothing (the
 *   place being left, while the next is prepared), 0 and up the settling frame, for the renderer to share its passes over.
 * @param {() => boolean} options.isBusy Whether programs or passes of the place are still being made.
 * @param {{ busy: () => boolean, warm: () => void, stop: () => void }} options.pipelines The renderer's pipeline warm-up:
 *   `warm()` begins it for what is in view, one pipeline at a time.
 * @param {() => Promise<void>} options.cardDone Resolves once the graphics card has drawn all it was given.
 * @param {() => Promise<void>} [options.yieldFrame]
 * @returns {(options?: { prepare?: Array<() => any>, place?: () => any }) => Promise<{ settledFrames: number }>} As `stageArrival`.
 */
export function createVeiledArrival({ page, isBusy, pipelines, cardDone, yieldFrame }) {
  return function stageVeiledArrival({ prepare = [], place = null } = {}) {
    let warmed = false,
      whole = 0;
    return stageArrival({
      prepare,
      place,
      yieldFrame,
      settleFrames: SETTLE_FRAMES,
      maxSettleFrames: MOST_SETTLE_FRAMES,
      isBusy: () => isBusy() || pipelines.busy() || whole < WHOLE_FRAMES,
      onPrepare: active => {
        page.arrivalFrame = active ? -2 : -1;
      },
      onSettleFrame: i => {
        if (i < PASS_FRAMES) {
          page.arrivalFrame = i;
          if (i === WARM_ON && !warmed) {
            warmed = true;
            pipelines.warm();
          }
        } else if (pipelines.busy()) page.arrivalFrame = PASS_FRAMES - 1;
        else page.arrivalFrame = PASS_FRAMES + whole++; // the near shadow map has a frame of its own before two whole ones
      },
      afterSettle: cardDone,
      onDone: () => {
        pipelines.stop();
        page.arrivalFrame = -1;
      },
    });
  };
}
