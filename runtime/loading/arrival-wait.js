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
 * @returns {((ready: Promise<unknown> | null) => Promise<boolean> | null) & { dispose: () => void }} Null for an immediate arrival. A wait resolves to true on arrival, false when another destination supersedes it or the page closes.
 */
export function createArrivalWait({ text = 'Preparing the place', doc = globalThis.document, after = MOMENT } = {}) {
  let bar = null,
    timer = 0,
    finish = null;
  function end(arrived = false) {
    clearTimeout(timer);
    finish?.(arrived);
    finish = null;
    bar?.hide();
  }
  function wait(ready) {
    end();
    if (!ready) return ready;
    timer = setTimeout(() => {
      bar ??= createLoadingBar({ doc, words: { step: (_, __, says) => says } });
      bar.show(1, 1, text, { over: true, full: 0, until: 0.95, within: THOUGHT });
    }, after);
    // A key and a map selection have different callers but share this single pending arrival.
    return new Promise((resolve, reject) => {
      finish = resolve;
      ready.then(
        () => finish === resolve && end(true),
        error => {
          if (finish !== resolve) return;
          finish = null;
          end();
          reject(error);
        },
      );
    });
  }
  return Object.assign(wait, {
    dispose() {
      end();
      bar?.dispose();
    },
  });
}
