/**
 * Paints a map's world sheet ahead of its first opening, while the page is idle: its relief on a worker, its letters and glyphs once,
 * then the whole sheet into the closed canvas in small steps. The first opening then shows it at once.
 * @level page
 * @module
 */
import { whenIdle } from '../../runtime/frames/when-idle.js';

const SETTLE_MS = 150; // after the world is first seen, before the page is asked for idle time
const LETTERS_MS = 80; // for the card to have made what the letters need, before the sheet is painted

/**
 * @param {object} options
 * @param {{ predictWorldView: () => object | null, primeWorld: (view: object) => Promise<boolean> }} options.panel `createMapPanel`'s.
 * @param {() => boolean} options.mayWarm Whether now is the time: the world is seen, nothing is arriving and the map is shut.
 * @param {(view: object) => Promise<boolean>} options.warmRelief Paints the relief of a view aside; false if it could not.
 * @param {() => void} options.warmLetters Draws samples of the sheet's letters and glyphs, once.
 * @param {object} [options.host=globalThis]
 * @returns {{ tend: () => void, letters: () => void, renew: () => void }} `tend` is cheap and called as often as one likes: it begins the
 *   work when it may. `letters` does that part at once (behind a title page that hides a held frame). `renew` after the page's size changed.
 */
export function createMapWarmer({ panel, mayWarm, warmRelief, warmLetters, host = globalThis }) {
  let warmedFor = '', // the size and density of the sheet that was painted, or is being painted
    waiting = false,
    hasLetters = false;
  const idle = work => whenIdle(work, { page: host });

  function letters() {
    if (hasLetters) return;
    hasLetters = true;
    warmLetters();
  }
  async function warm() {
    waiting = false;
    const view = mayWarm() && panel.predictWorldView();
    if (!view) return;
    const size = `${view.w}x${view.h}@${view.u}`;
    if (size === warmedFor) return;
    warmedFor = size;
    if (!(await warmRelief(view))) {
      if (warmedFor === size) warmedFor = '';
      return;
    }
    idle(() => {
      if (!mayWarm()) return;
      letters();
      host.setTimeout(() => idle(() => mayWarm() && panel.primeWorld(view)), LETTERS_MS);
    });
  }
  function tend() {
    if (warmedFor || waiting || !mayWarm()) return;
    if (typeof host.Worker !== 'function' || typeof host.OffscreenCanvas !== 'function') return;
    waiting = true;
    host.setTimeout(() => idle(warm), SETTLE_MS);
  }
  return {
    tend,
    letters,
    renew() {
      if (!warmedFor) return;
      warmedFor = '';
      tend();
    },
  };
}
