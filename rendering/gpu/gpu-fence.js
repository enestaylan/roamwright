/**
 * Non-blocking WebGL2 GPU command fence tracker: lets paced uploaders detect when the GPU
 * is still draining a prior shader compile or heavy buffer upload without stalling the CPU.
 *
 * ```js
 * const fence = createGpuFence(renderer);
 * fence.mark(); // after a heavy frame; `fence.busy()` until the card is through
 * ```
 *
 * @level matter
 * @need to know when the card has done what I gave it, and not wait for it
 * @module
 */

import { createNextTask } from '../../runtime/frames/next-task.js';

const FENCE_GIVE_UP_MS = 4000; // a fence not passed by then is not waited for (a page in the background, a lost context)
const FENCE_POLL_MS = 2; // milliseconds between non-blocking fence checks while a pipeline builds

/**
 * Creates a lightweight WebGL2 sync-object tracker bound to `renderer`.
 * Falls back cleanly to a no-op when WebGL2 `fenceSync` is unavailable.
 *
 * @param {THREE.WebGLRenderer | null | undefined} renderer
 * @returns {{ mark: () => void, busy: () => boolean, drop: () => void }}
 */
export function createGpuFence(renderer) {
  const gl = typeof renderer?.getContext === 'function' ? renderer.getContext() : null;
  const canFence = !!(gl && typeof gl.fenceSync === 'function' && typeof gl.getSyncParameter === 'function');
  let pendingSync = null;

  function drop() {
    if (pendingSync && gl) gl.deleteSync(pendingSync);
    pendingSync = null;
  }

  function mark() {
    if (!canFence) return;
    drop();
    pendingSync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  function busy() {
    if (!pendingSync || !gl) return false;
    const status = gl.getSyncParameter(pendingSync, gl.SYNC_STATUS);
    if (status === gl.SIGNALED || status === null) {
      drop();
      return false;
    }
    return true;
  }

  // Yields frames until any pending GPU fence signals (capped at `maxWaits`), calling `onFrame` after each paint.
  async function drain(painted, signal, onFrame, maxWaits = 6) {
    await painted();
    signal?.throwIfAborted();
    onFrame?.();
    for (let waits = 0; waits < maxWaits && busy(); waits++) {
      await painted();
      signal?.throwIfAborted();
      onFrame?.();
    }
    drop();
  }

  // Yields frames (capped at `maxTries`) while a shared frame upload budget is already full.
  async function waitSharedRoom(handOver, yieldFrame, maxTries = 2) {
    for (let tries = 0; tries < maxTries && handOver?.frameFull?.(); tries++) await yieldFrame();
  }

  return { mark, busy, drain, waitSharedRoom, drop };
}

/**
 * Whether a frame with `byteBudget` (or shared `handOver`) still has room for `bytes` more upload work.
 *
 * @param {object | null} handOver The page's shared upload budget, if it has one.
 * @param {number} bytes What is to be sent now.
 * @param {boolean} didWorkThisFrame Whether anything went up this frame yet: the first thing always may, however large.
 * @param {number} byteBudget Bytes a frame may send, where there is no shared budget.
 * @param {number} bytesThisFrame Bytes sent this frame.
 */
export function hasUploadRoom(handOver, bytes, didWorkThisFrame, byteBudget, bytesThisFrame) {
  if (!didWorkThisFrame) return true;
  if (handOver?.frameFull?.()) return false;
  if (handOver?.shareLeft) return handOver.shareLeft() >= bytes;
  return bytesThisFrame + bytes <= byteBudget;
}

/**
 * A wait until the card has passed a fence, asked without blocking.
 *
 * @returns {(gl: WebGL2RenderingContext, waiting: WebGLSync | null) => Promise<void>} Resolves once the card has passed `waiting`, which it
 *   deletes: at once when there is none, and after four seconds however it stands.
 */
export function createFenceWait() {
  const nextTask = createNextTask(); // checks a fence on the next task without a nested setTimeout floor
  return (gl, waiting) => {
    if (!waiting) return Promise.resolve();
    return new Promise(resolve => {
      const since = performance.now();
      const ask = () => {
        const passed = gl.clientWaitSync(waiting, 0, 0) !== gl.TIMEOUT_EXPIRED;
        if (!passed && performance.now() - since < FENCE_GIVE_UP_MS) {
          setTimeout(ask, FENCE_POLL_MS);
          return;
        }
        gl.deleteSync(waiting);
        resolve();
      };
      nextTask(ask);
    });
  };
}

/**
 * Waits, without holding the page up, until the card has done all it was given so far: a first frame is seen only then, for the card fits each program to
 * what it draws into as it first draws with it.
 *
 * @param {THREE.WebGLRenderer} renderer
 * @returns {Promise<void>} At once where the renderer has no card behind it, and after four seconds however it stands.
 */
export function cardFinishes(renderer) {
  const gl = renderer.getContext?.();
  if (typeof gl?.fenceSync !== 'function' || typeof gl.clientWaitSync !== 'function') return Promise.resolve();
  const waiting = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return createFenceWait()(gl, waiting);
}
