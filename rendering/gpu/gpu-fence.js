/**
 * Non-blocking WebGL2 GPU command fence tracker: lets paced uploaders detect when the GPU
 * is still draining a prior shader compile or heavy buffer upload without stalling the CPU.
 *
 * @level matter
 * @module
 */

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
