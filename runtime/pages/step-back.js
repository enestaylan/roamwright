/**
 * What Esc does on a page with a world: whatever lies over the world goes, the topmost first, one at each press, and with nothing left the
 * press leaves the place. A browser keeps for itself the Esc that gives a taken mouse back; that press counts too.
 *
 * ```js
 * const back = createStepBack({ steps: [() => false, () => true] }); // the first that says it did something ends the press
 * back.step();
 * ```
 *
 * @level page
 * @need Esc that puts away whatever lies over the world, the topmost first
 * @module
 */

const TOLD_LATE = 60; // milliseconds after the mouse is free until a window that lost the keyboard is known

/**
 * @param {object} options
 * @param {ReadonlyArray<(byKey: boolean) => boolean | void>} options.steps From the topmost down: each puts its own away and says whether
 *   there was any. `byKey` is false for a double click, which a page may let do less (never leave a room, say).
 * @param {() => boolean} [options.isFreeing] Whether a mouse given back by the browser counts as a press just now (not where a panel that
 *   was opened gave it back, nor in a film).
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ step: (byKey?: boolean) => boolean, mouseFreed: () => void }} `step` says whether anything went; `mouseFreed` is called each
 *   time the mouse is no longer taken.
 */
export function createStepBack({ steps, isFreeing = () => true, host = globalThis }) {
  let isOurs = false; // the page itself gave the mouse back
  function step(byKey = true) {
    const doc = host.document;
    if (doc?.pointerLockElement) {
      isOurs = true;
      doc.exitPointerLock();
    }
    return steps.some(put => put(byKey) === true);
  }
  return {
    step,
    mouseFreed() {
      const wasOurs = isOurs;
      isOurs = false;
      if (wasOurs || !isFreeing()) return;
      // a window that lost the keyboard gave the mouse back too, and nobody pressed anything then
      host.setTimeout(() => {
        if (host.document.hasFocus() && isFreeing()) step(true);
      }, TOLD_LATE);
    },
  };
}
