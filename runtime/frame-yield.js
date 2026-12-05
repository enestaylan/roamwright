// A timer also releases the caller when animation frames are suspended.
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
// A promise kept once the next frame has been painted: a task queued from the frame's own callback runs after its paint. What
// was just put on the page is then on the screen before a long job begins.
export const painted = (maxWaitMs = 50) => nextFrame(maxWaitMs).then(() => new Promise(resolve => setTimeout(resolve, 0)));
// Watches the frames drawn from now until the function it gives is called, which gives the longest time between two of them
// in milliseconds: what a job run meanwhile cost the eye, whichever of its parts held the page. Frames are not drawn on a
// hidden page, so a caller leaves a hidden page's answer out.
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
