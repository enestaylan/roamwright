/**
 * Non-blocking WebGL2 GPU command fence tracker: lets paced uploaders detect when the GPU
 * is still draining a prior shader compile or heavy buffer upload without stalling the CPU.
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

  return { mark, busy, drain, drop };
}
