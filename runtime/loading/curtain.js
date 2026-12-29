/**
 * The dark drawn over the page while the visitor is moved: faded in and out, or cut to at once.
 *
 * ```js
 * const element = document.createElement('div'); // dark and as large as the page
 * const curtain = createCurtain({ element: () => element });
 * curtain.cutToBlack();
 * ```
 *
 * @level world
 * @need to fade the page to black, move the visitor and fade in again
 * @module
 */

/**
 * @param {object} options
 * @param {() => HTMLElement} options.element The full-screen dark element; its CSS transition fades its `opacity`.
 * @param {number} [options.fadeMs=430] The transition's length, and a frame, in milliseconds.
 * @param {() => number} [options.now] Clock in milliseconds.
 * @param {() => void} [options.beforeLift] Called as `fadeTo(0)` begins to lift the dark: the last touch to what will be seen.
 * @returns {{ fadeTo: (share: number) => Promise<void>, cutToBlack: () => void, isDark: () => boolean, isClear: () => boolean,
 *   isHeld: () => boolean }} `fadeTo(1)` darkens and `fadeTo(0)` lifts, resolved when done. `isDark()`: the screen is dark or
 *   going dark, so what begins now is not seen to begin. `isClear()`: nothing dark is over the view or still lifting from it.
 *   `isHeld()`: the dark was cut to, and whoever cut to it brings the screen back: a fade begun earlier does not lift it.
 */
export function createCurtain({ element, fadeMs = 430, now = () => performance.now(), beforeLift }) {
  let held = false,
    settles = 0; // when the last fade ends

  function fadeTo(share) {
    if (!share) beforeLift?.();
    element().style.opacity = share;
    held = false;
    settles = now() + fadeMs;
    return new Promise(done => setTimeout(done, fadeMs));
  }
  // At once, with no fade: a view cut to from afar fades in on its own first picture, and the place left is not seen going dark.
  function cutToBlack() {
    const dark = element();
    dark.style.transition = 'none';
    dark.style.opacity = 1;
    void dark.offsetWidth; // the dark is drawn before the fade is given back its transition
    dark.style.transition = '';
    held = true;
    settles = now();
  }
  return {
    fadeTo,
    cutToBlack,
    isDark: () => +element().style.opacity === 1,
    isClear: () => !+element().style.opacity && now() >= settles,
    isHeld: () => held,
  };
}
