/**
 * Fades to black and back that keep to a scene's own clock, so that pausing the scene pauses the fade.
 *
 * ```js
 * const curtain = document.createElement('div');
 * const fade = createSceneFade((frames, timing) => curtain.animate(frames, timing));
 * ```
 *
 * @level world
 * @need a fade to black that stops when the film is paused
 * @module
 */

/**
 * Drives a black curtain on the scene clock, including when playback pauses.
 * @param {(keyframes: object[], options: object) => Animation} animate Creates an opacity animation on the host's curtain.
 * @returns {{start: (at: number, fadeIn: number, hold: number, fadeOut: number) => void,
 *   update: (seconds: number) => void, clear: () => void}}
 */
export function createSceneFade(animate) {
  let animation = null;
  let startedAt = 0;
  let endsAt = 0;
  let lastTime = -1;

  function clear() {
    animation?.cancel();
    animation = null;
    lastTime = -1;
  }

  // With a paused animation the browser interpolates opacity without the scene building CSS strings each frame.
  function start(at, fadeIn, hold, fadeOut) {
    clear();
    const duration = fadeIn + hold + fadeOut;
    if (duration <= 0) return;
    startedAt = at;
    endsAt = at + duration;
    animation = animate(
      [
        { opacity: 0, offset: 0 },
        { opacity: 1, offset: fadeIn / duration },
        { opacity: 1, offset: (fadeIn + hold) / duration },
        { opacity: 0, offset: 1 },
      ],
      { duration: duration * 1000, fill: 'both' },
    );
    animation.pause();
    update(at);
  }

  function update(seconds) {
    if (!animation) return;
    if (seconds >= endsAt) {
      clear();
      return;
    }
    const time = Math.max(0, seconds - startedAt) * 1000;
    if (time === lastTime) return;
    animation.currentTime = lastTime = time;
  }

  return { start, update, clear };
}
