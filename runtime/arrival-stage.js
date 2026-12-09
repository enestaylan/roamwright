import { nextFrame } from './frame-yield.js';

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
