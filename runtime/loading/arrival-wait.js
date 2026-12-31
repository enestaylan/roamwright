/**
 * Tells a visitor who goes elsewhere in a world that the place is still being made: they stay where they are, and a bar over the page says so until they are set down there.
 * What is there within a moment is not worth a bar, and none flashes by.
 *
 * ```js
 * const wait = createArrivalWait({ text: 'Preparing the place' });
 * await wait(new Promise(resolve => setTimeout(resolve, 10))); // too soon for a bar
 * wait(null); // null: all stands there already
 * ```
 *
 * @level page
 * @need a visitor who jumps to a place that is not ready sees that it is loading
 * @module
 */
import { createLoadingBar } from './loading-page.js';

const MOMENT = 300, // milliseconds within which nobody asks where they are going
  THOUGHT = 3000; // about so long it takes, for the bar to go by

/**
 * @param {object} [o]
 * @param {string} [o.text] What the bar says.
 * @param {Document} [o.doc]
 * @param {number} [o.after=300] Milliseconds before the bar is shown.
 * @returns {((ready: Promise<any> | null) => Promise<any> | null) & { dispose: () => void }} Takes what is waited for and gives it back; the last asked for alone is told.
 */
export function createArrivalWait({ text = 'Preparing the place', doc = globalThis.document, after = MOMENT } = {}) {
  let bar = null,
    timer = 0,
    waits = null;
  function end() {
    clearTimeout(timer);
    waits = null;
    bar?.hide();
  }
  function wait(ready) {
    end();
    if (!ready) return ready;
    waits = ready;
    timer = setTimeout(() => {
      bar ??= createLoadingBar({ doc, words: { step: (_, __, says) => says } });
      bar.show(1, 1, text, { over: true, full: 0, until: 0.95, within: THOUGHT });
    }, after);
    const isHere = () => waits === ready && end();
    ready.then(isHere, isHere);
    return ready;
  }
  return Object.assign(wait, {
    dispose() {
      end();
      bar?.dispose();
    },
  });
}
