/**
 * Shader programs put to use before they are needed. A driver finishes a program only when it is first used, which can hold a frame
 * for tens of milliseconds; here that happens a few at a time, behind other work.
 *
 * ```js
 * const { useAtFrameStart } = createFirstUse({ renderer });
 * useAtFrameStart(); // at the head of each frame
 * ```
 *
 * @level part
 * @need shaders put to use a few at a time, so that none holds a frame
 * @module
 */

/**
 * Initialize a compiled Three.js program before other draws reach the driver.
 * Call useAtFrameStart() at the beginning of each frame. When rendering stops,
 * a timeout drains requests that would otherwise never resolve.
 *
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer The renderer whose programs they are.
 * @param {number} [options.waitMs=250] After this long without a frame the page is not drawing, and programs are put to use at once.
 * @param {() => number} [options.now] The clock, milliseconds.
 * @returns {object} `useAtFrameStart()` at the start of each frame; `putToUse(programs, signal)` gives a promise kept when they have
 *   been used; `schedule`, `useProgram` and `hasWaiting` are the steps it is made of.
 */
export function createFirstUse({ renderer, waitMs = 250, now = () => performance.now() }) {
  const initialized = new WeakSet();
  const waiting = [];
  let frameBegan = -Infinity;

  function useProgram(program) {
    if (!program.program || initialized.has(program.program)) return;
    const gl = renderer.getContext();
    const previous = renderer.debug.checkShaderErrors;
    try {
      renderer.debug.checkShaderErrors = previous && !gl.getProgramParameter(program.program, gl.LINK_STATUS);
      program.getUniforms();
      initialized.add(program.program);
    } finally {
      renderer.debug.checkShaderErrors = previous;
    }
  }
  function putToUse(programs, signal) {
    if (signal?.aborted) return Promise.reject(signal.reason);
    const pending = programs.filter(program => program?.program && !initialized.has(program.program));
    if (!pending.length) return Promise.resolve();
    if (now() - frameBegan > waitMs) {
      pending.forEach(useProgram);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const request = { remaining: pending.length, finish, fail };
      const timer = setTimeout(drainRequest, waitMs * (pending.length + 1));
      for (const program of pending) {
        const existing = waiting.find(entry => entry.program === program && !entry.request);
        if (existing) existing.request = request;
        else waiting.push({ program, request });
      }
      signal?.addEventListener('abort', abort, { once: true });
      function finish() {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        resolve();
      }
      function fail(error) {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].request === request) waiting.splice(i, 1);
        reject(error);
      }
      function abort() {
        fail(signal.reason);
      }
      function drainRequest() {
        for (let i = 0; i < waiting.length; ) {
          if (waiting[i].request === request) useOne(waiting.splice(i, 1)[0]);
          else i++;
        }
      }
    });
  }
  function schedule(program) {
    if (!program?.program || initialized.has(program.program)) return;
    if (waiting.some(entry => entry.program === program)) return;
    waiting.push({ program, request: null });
  }
  function useOne({ program, request }) {
    try {
      useProgram(program);
      if (request && --request.remaining === 0) request.finish();
    } catch (error) {
      request?.fail(error);
    }
  }
  function useAtFrameStart() {
    frameBegan = now();
    if (!waiting.length) return;
    // Skip programs still compiling/linking in parallel so gl.getProgramParameter(LINK_STATUS) never blocks a frame.
    const index = waiting.findIndex(({ program }) => typeof program.isReady !== 'function' || program.isReady());
    if (index < 0) return;
    useOne(waiting.splice(index, 1)[0]);
  }
  const hasWaiting = () => waiting.length > 0;
  return { hasWaiting, putToUse, schedule, useAtFrameStart, useProgram };
}
