/**
 * Decides when shaders are compiled: all at once behind a loading screen, and a few at a time once somebody walks about.
 *
 * ```js
 * const beginCompiles = root => renderer.compileAsync(root, camera, scene),
 *   schedule = createCompilationSchedule({ renderer, scene, beginCompiles, putToUse: async () => {}, useProgram: () => {} });
 * await schedule.warmShaders(scene, { blocking: true });
 * ```
 *
 * @level part
 * @need shaders all built behind the loading bar, and a few at a time after it
 * @module
 */

/**
 * Coordinate shader compilation and first use across an application's render passes.
 * During loading, await `warmShaders(roots, { blocking: true })` to pass the blocking
 * flag to `beginCompiles` and submit shader programs together. During play, omit
 * the flag to follow the application's incremental schedule. The roots can be one
 * subtree or several disjoint subtrees that share a lighting environment.
 * `beginWarm()`, which starts the scene's compiles while the next loading step runs, calls
 * `beginCompiles(scene, false, false, undefined, true)`: its last argument asks for them a slice at a
 * time (a shader warm-up's `compiledPaced`), so no one task holds the whole scene's; the programs it
 * added are put to use once they have linked.
 * `keepWarming()` calls `beginWarm()` every `everyMs` while a long loading step builds, so the
 * programs of what it has built so far link on the driver's threads while it builds the rest,
 * rather than all after it; it returns the function that stops it.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer The renderer whose programs they are.
 * @param {THREE.Scene} options.scene The scene they are compiled for; its lights and fog decide which program a material needs.
 * @param {Function} options.beginCompiles Starts compiling a scene and gives a promise.
 * @param {Function} options.putToUse Uses compiled programs once, spread over frames (`createFirstUse`).
 * @param {Function} options.useProgram Uses one program at once.
 * @param {number} [options.timeoutMs=20000] After this long the world goes on without the rest, milliseconds.
 * @param {(error: Error) => void} [options.onError] Told of a compile that failed or came too late.
 */
export function createCompilationSchedule({ renderer, scene, beginCompiles, putToUse, useProgram, timeoutMs = 20000, onError = () => {} }) {
  let warmed = false;
  const interrupted = new WeakMap();
  const programs = () => renderer.info.programs;
  const addedSince = known => programs().filter(program => !known.has(program));
  function beginWarm() {
    if (warmed) return;
    const known = new Set(programs());
    try {
      // sliced, its programs are added as it goes: those it added are known once it is done
      const done = beginCompiles(scene, warmed, false, undefined, true);
      return Promise.resolve(done)
        .then(() => putToUse(addedSince(known)))
        .catch(onError);
    } catch (error) {
      onError(error);
    }
  }
  // Disjoint subtrees of one scene can share a pass without being reparented. A blocking load
  // may submit them together and initialize the programs before its first draw.
  async function warmShaders(root = scene, { blocking = false, signal, retryKey = root } = {}) {
    signal?.throwIfAborted();
    if (Array.isArray(root)) {
      const roots = root;
      if (!roots.length) return;
      root = {
        roots,
        traverse(visit) {
          for (const tree of roots) tree.traverse(visit);
        },
        traverseVisible(visit) {
          // The target scene already contributes its visible lights. Only detached roots
          // bring additional lights to Three's compile pass.
          for (const tree of roots) {
            let parent = tree;
            while (parent && parent !== scene) parent = parent.parent;
            if (!parent) tree.traverseVisible(visit);
          }
        },
      };
    }
    const known = new Set(programs());
    const unfinished = signal && interrupted.get(retryKey);
    if (unfinished) for (const program of known) if (unfinished.has(program)) known.delete(program);
    let timer, onAbort;
    const deadline = signal && new AbortController();
    const active = signal && AbortSignal.any([signal, deadline.signal]);
    try {
      const done = beginCompiles(root, warmed, blocking, active);
      if (root !== scene && !warmed && !blocking && !signal) {
        Promise.resolve(done).catch(onError);
        return;
      }
      const limit = new Promise((resolve, reject) => {
        if (!active) {
          timer = setTimeout(resolve, timeoutMs);
          return;
        }
        onAbort = () => reject(active.reason);
        if (active.aborted) {
          onAbort();
          return;
        }
        active.addEventListener('abort', onAbort, { once: true });
        timer = setTimeout(() => deadline.abort(new Error('Shader preparation timed out')), timeoutMs);
      });
      await Promise.race([done, limit]);
      active?.throwIfAborted();
      if (root === scene) {
        for (const program of programs()) useProgram(program);
        warmed = true;
      } else if (blocking) {
        for (const program of addedSince(known)) useProgram(program);
      } else await putToUse(addedSince(known), active);
      if (unfinished) interrupted.delete(retryKey);
    } catch (error) {
      if (signal) {
        const unclaimed = unfinished || new WeakSet();
        for (const program of addedSince(known)) unclaimed.add(program);
        interrupted.set(retryKey, unclaimed);
        // Other passes in the same preparation may still have an incremental submission queued.
        deadline.abort(error);
        if (signal.aborted) throw signal.reason;
      }
      onError(error);
      if (signal) throw error;
    } finally {
      clearTimeout(timer);
      if (onAbort) active.removeEventListener('abort', onAbort);
    }
  }
  /**
   * Starts the scene's compiles every `everyMs` until the returned function is called.
   * @param {object} [options]
   * @param {number} [options.everyMs=150] Milliseconds between two starts.
   * @param {(run: () => void, ms: number) => unknown} [options.setTimer] Schedules `run` once.
   * @param {(timer: unknown) => void} [options.clearTimer] Cancels what `setTimer` scheduled.
   * @returns {() => void} Stops it.
   */
  function keepWarming({ everyMs = 150, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
    let timer = null,
      stopped = false;
    const tick = () => {
      if (stopped) return;
      beginWarm();
      timer = setTimer(tick, everyMs);
    };
    timer = setTimer(tick, everyMs);
    return () => {
      stopped = true;
      clearTimer(timer);
    };
  }
  return { beginWarm, keepWarming, warmShaders };
}
