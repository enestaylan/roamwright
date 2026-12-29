/**
 * Keeps drawing at the current quality while the next level’s programs link. A newer request cancels the pending one. If linking fails or
 * takes too long, the current level stays in use. The timeout can run only when the page’s thread is free.
 *
 * ```js
 * const warmup = createShaderWarmup({ renderer, scene, camera });
 * const change = createLevelChange({
 *   isAnother: (from, to) => from.post !== to.post,
 *   link: createLevelPrograms({ warmup, scene, camera, sun }),
 *   draw: (figures, told) => console.log(told.name),
 *   onGivenUp: told => console.log(`still at ${told.name}`),
 * });
 * change.to({ post: true }, { name: 'medium' }); // the first level is drawn at once
 * change.to({ post: false }, { name: 'low' }); // wait for the new programs
 * change.now({ post: true }, { name: 'medium' }); // cancel the change and draw immediately
 * ```
 *
 * @level part
 * @need a quality change with cancellation and a time limit
 * @module
 */

/** How long a change may wait for what it is drawn with, in milliseconds: a busy computer took two seconds. */
export const LINK_LIMIT_MS = 10000;

/**
 * @param {object} o
 * @param {(figures: object, told: object) => void} o.draw Draws with these figures from now on.
 * @param {((figures: object, signal: AbortSignal) => Promise<unknown> | null) | null} [o.link] Makes ready what they are drawn with; `signal` is aborted once nobody
 *   waits for it any more. Null, or a function that gives null, where there is nothing to wait for.
 * @param {(from: object, to: object) => boolean} [o.isAnother] Whether the one is drawn with other things than the other.
 * @param {(isWaiting: boolean) => void} [o.onWait] Told when a change begins to wait and when it no longer does.
 * @param {(told: object) => void} [o.onGivenUp] Told what was told of the level that stays, when a change is given up.
 * @param {number} [o.limitMs] How long a change may wait.
 * @param {(line: string) => void} [o.say] Where a change that was given up is told; the browser's console unless given.
 * @returns {{ to: (figures: object, told: { name: string }) => void, now: (figures: object, told: { name: string }) => void }} `to` changes when all is ready, and a
 *   newer change takes the place of one that waits; `now` changes at once, whatever it costs.
 */
export function createLevelChange({
  draw,
  link = null,
  isAnother = () => true,
  onWait = () => {},
  onGivenUp = () => {},
  limitMs = LINK_LIMIT_MS,
  say = line => console.warn(line),
}) {
  let drawn = null, // the figures in use and what was told of them
    waiting = null;
  function rest() {
    if (!waiting) return;
    const { timer, stop } = waiting;
    waiting = null;
    clearTimeout(timer);
    stop.abort();
    onWait(false);
  }
  function now(figures, told) {
    rest();
    drawn = { figures, told };
    draw(figures, told);
  }
  function giveUp(name, why) {
    rest();
    say(`Quality: ${name} is given up, ${why}; the picture stays at ${drawn.told.name}.`);
    onGivenUp(drawn.told);
  }
  function to(figures, told) {
    rest();
    const stop = new AbortController(),
      linking = drawn && isAnother(drawn.figures, figures) ? link?.(figures, stop.signal) : null;
    if (!linking) return now(figures, told);
    const mine = { stop, timer: setTimeout(() => giveUp(told.name, `for it was not ready after ${limitMs / 1000} s`), limitMs) };
    waiting = mine;
    onWait(true);
    linking.then(
      () => waiting === mine && now(figures, told),
      error => waiting === mine && giveUp(told.name, `for it could not be made ready (${error?.message ?? error})`),
    );
  }
  return { to, now };
}
