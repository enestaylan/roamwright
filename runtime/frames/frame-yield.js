/**
 * Waits that give the page back its frame: for the next frame, or until that frame can be seen. For long jobs on the page's own
 * thread.
 *
 * ```js
 * for (const house of ['mill', 'inn']) {
 *   console.log('raising the ' + house);
 *   await nextFrame(); // the page draws, and the visitor sees how far it has come
 * }
 * ```
 *
 * @level matter
 * @need long work that lets the page draw between its steps
 * @module
 */

/**
 * A timer also releases the caller when animation frames are suspended.
 *
 * @param {number} [maxWaitMs=50] The longest to wait where no frames are drawn (a hidden tab), milliseconds.
 * @returns {Promise<void>} Kept when the next frame begins.
 */
export const nextFrame = (maxWaitMs = 50) =>
  new Promise(resolve => {
    const done = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      resolve();
    };
    const timer = setTimeout(done, maxWaitMs),
      frame = requestAnimationFrame(done);
  });
/**
 * The next frame, or the next turn of the loop where nothing draws frames (a worker, a test).
 *
 * @returns {Promise<void>}
 */
export const nextFrameOrTurn = () =>
  typeof requestAnimationFrame === 'function' ? nextFrame() : new Promise(resolve => setTimeout(resolve, 0));
/**
 * A promise kept once the next frame has been painted: a task queued from the frame's own callback runs after its paint. What was just
 * put on the page is then on the screen before a long job begins.
 *
 * @param {number} [maxWaitMs=50] The longest to wait where no frames are drawn, milliseconds.
 * @returns {Promise<void>} Where there are no frames at all (a test), kept at the next turn.
 */
export const painted = (maxWaitMs = 50) =>
  (typeof requestAnimationFrame === 'function' ? nextFrame(maxWaitMs) : Promise.resolve()).then(
    () => new Promise(resolve => setTimeout(resolve, 0)),
  );
/**
 * Watches the frames drawn from now until the function it gives is called, which gives the longest time between two of them
 * in milliseconds: what a job run meanwhile cost the eye, whichever of its parts held the page. Frames are not drawn on a
 * hidden page, so a caller leaves a hidden page's answer out.
 */
export function watchFrames(now = () => performance.now()) {
  let last = now(),
    longest = 0,
    frame;
  const tick = (t = now()) => {
    longest = Math.max(longest, t - last); // by the frames' own times, which are the display's: no jitter of when the callback ran
    last = t;
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    return Math.max(longest, now() - last);
  };
}
