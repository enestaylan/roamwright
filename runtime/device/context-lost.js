/**
 * WebGL context-loss recovery controller: steps down quality for one visit when a visible page
 * drops its GPU context, preserves manual Settings choices, ignores background-tab or pagehide
 * losses, caps consecutive renewals per session, and reloads or renews the page in place.
 * Worker-safe: canvas and browser host enter via parameters.
 *
 * ```js
 * const stop = watchContextLost({ canvas, getQuality, isInWorld, keepOnce, keepFit, hasManualChoice, onRenew, onReload });
 * ```
 *
 * @level world
 * @need a page that comes back when the graphics card has dropped it
 * @module
 */
import { LEVELS, presetOf } from './quality-store.js';

/**
 * Returns the next lower quality preset in `levels`, or the lowest if already at the bottom; from a level of a ladder, the preset it stands on.
 *
 * @param {string} name Current quality level name.
 * @param {ReadonlyArray<string>} [levels=LEVELS] Ordered preset names from lowest to highest.
 * @returns {string}
 */
export function lowerQualityLevel(name, levels = LEVELS) {
  return levels.includes(name) ? levels[Math.max(0, levels.indexOf(name) - 1)] : presetOf(name);
}

/**
 * Watches a WebGL canvas for `webglcontextlost` and schedules automatic recovery.
 *
 * @param {object} options
 * @param {HTMLCanvasElement} options.canvas WebGL canvas element.
 * @param {() => string} options.getQuality Returns the active quality preset name.
 * @param {() => boolean} options.isInWorld Returns true when the visitor is in the world (false on title).
 * @param {(preset: string) => void} options.keepOnce Stores a one-visit preset override for the next page.
 * @param {(preset: string) => void} options.keepFit Stores the fitted preset when no manual choice exists.
 * @param {(preset: string) => void} [options.keepTooMuch] Stores the preset the picture was lost with, which is not tried again by itself.
 * @param {() => string | null} options.hasManualChoice Returns the saved manual quality choice, or null.
 * @param {() => void} options.onRenew Renews the world in place where the visitor stands.
 * @param {() => void} [options.onReload] Reloads the page when not yet in the world (defaults to `location.reload()`).
 * @param {(message: string, seconds: number) => void} [options.onNotify] Displays a user-facing notice.
 * @param {(category: string, message: string) => void} [options.onLog] Records a diagnostic log note.
 * @param {ReadonlyArray<string>} [options.levels=LEVELS]
 * @param {string} [options.storageKey='roamwright:context-renews'] Session storage key counting renewals.
 * @param {number} [options.maxRenews=3] Maximum automatic renewals in one tab session. The count lives in session storage:
 *   where the browser denies storage every loss is renewed, and nothing counts.
 * @param {number} [options.restoreWaitMs=1500] Milliseconds to wait before renewing after context loss.
 * @param {object} [options.host=globalThis] Host exposing `window`, `document`, `sessionStorage`, `location`, `setTimeout`.
 * @returns {{ dispose: () => void }}
 */
export function watchContextLost({
  canvas,
  getQuality,
  isInWorld,
  keepOnce,
  keepFit,
  keepTooMuch = () => {},
  hasManualChoice,
  onRenew,
  onReload,
  onNotify = () => {},
  onLog = () => {},
  levels = LEVELS,
  storageKey = 'roamwright:context-renews',
  maxRenews = 3,
  restoreWaitMs = 1500,
  host = globalThis,
}) {
  const win = host.window ?? host;
  const doc = host.document;
  let storage = null;
  try {
    storage = host.sessionStorage;
  } catch {
    // Graphics recovery must not depend on a browser allowing storage.
  }
  let lost = false;
  let leaving = false;

  const onPageHide = () => {
    leaving = true;
  };

  function renew() {
    let renews = 0;
    try {
      renews = +(storage?.getItem(storageKey) || 0);
    } catch {
      // Without a readable count this loss is still renewed: a dead canvas is the worse outcome, though nothing then caps the next.
    }
    if (renews >= maxRenews) return;
    try {
      storage?.setItem(storageKey, String(renews + 1));
    } catch {
      // The counter only guards repeat renewals; it is not required for this one.
    }
    if (!isInWorld()) {
      if (onReload) onReload();
      else host.location?.reload?.();
      return;
    }
    onNotify('The graphics card dropped the picture: loading it again where you are.', 3);
    onRenew();
  }

  const onLost = () => {
    if (lost || leaving) return;
    lost = true;
    const unseen = !!doc?.hidden;
    const quality = getQuality();
    onLog(
      'perf',
      `the graphics card dropped the page's picture (WebGL context lost) at ${quality}: loading afresh ${unseen ? 'as it was (the page was not shown)' : 'a preset lower'}`,
    );
    if (!unseen) {
      const next = lowerQualityLevel(quality, levels);
      keepOnce(next);
      if (!hasManualChoice()) keepFit(next);
      if (next !== quality) keepTooMuch(quality);
    }
    host.setTimeout(renew, restoreWaitMs);
  };

  win?.addEventListener?.('pagehide', onPageHide);
  canvas?.addEventListener?.('webglcontextlost', onLost);

  return {
    dispose() {
      win?.removeEventListener?.('pagehide', onPageHide);
      canvas?.removeEventListener?.('webglcontextlost', onLost);
    },
  };
}
