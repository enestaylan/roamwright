/**
 * The steps of browser history a panel over a running world takes, for a router that writes one address at a time
 * ({@link runtime/pages/url-router!createUrlRouter | createUrlRouter}): opening a panel is a step, so the browser's Back closes it instead of leaving the site; closing it
 * by its own button takes that step back, so opening and closing leaves no dead steps behind; and the place under the open panel
 * is kept for the tab, so a page reloaded with the panel open can return to it. It is kept in session storage and not in the
 * step's own state: a server that answers a panel's address with a redirect (a folder's missing slash, a page served for every
 * address) makes the browser drop that state on a reload. Worker-safe: the host enters via parameters.
 *
 * ```js
 * let open = null;
 * const steps = createPanelHistory({ getPanel: () => open, inWorld: () => true, shownPath: () => 'location/mill' });
 * open = 'wiki';
 * console.log(steps.next().push); // true: the panel is a step of its own
 * ```
 *
 * @level world
 * @need the browser's Back closing a panel instead of leaving the world
 * @module
 */

/**
 * @param {object} options
 * @param {() => string | null} options.getPanel The open panel's id, or null.
 * @param {() => boolean} options.inWorld Whether a world stands behind the panel (a page over a title is a page of its own).
 * @param {() => string} options.shownPath The path in the address bar (`createUrlRouter`'s).
 * @param {string} [options.key='panel-under'] The session storage key the place under the open panel is kept at.
 * @param {object} [options.host=globalThis] Host exposing `history` and `sessionStorage`.
 * @returns {{ next: (stepped?: boolean) => { push: boolean, state: object | null }, moved: () => void }}
 *   `next(stepped)` answers the router's `consumeHistoryMode`: a new step when a panel has opened over the world or the open one
 *   turned a page (`stepped`); it also takes back a closed panel's steps. The state it records is `{ over, steps, page }`: the
 *   path under the panel, how many steps the panel has taken, and whether this one is a page turned within it.
 *   `moved()`: the browser went back or forward by itself and the panels were set to match, so nothing is a new step.
 */
export function createPanelHistory({ getPanel, inWorld, shownPath, key = 'panel-under', host = globalThis }) {
  let open = getPanel();
  let kept = null;
  // Keeps, or forgets, the place under the open panel.
  function keep(over) {
    const text = open && over != null ? JSON.stringify({ panel: open, over }) : '';
    if (text === kept) return;
    kept = text;
    try {
      if (text) host.sessionStorage.setItem(key, text);
      else host.sessionStorage.removeItem(key);
    } catch {
      // storage refused: a reload opens the panel over the title
    }
  }
  function step(stepped) {
    const was = open,
      state = host.history?.state ?? null;
    open = getPanel();
    if (!open) {
      // closed by hand: the panel's own steps are still under this one
      if (was && state?.steps > 0) host.history.go(-state.steps);
      return { push: false, state: null };
    }
    if (!was && inWorld()) return { push: true, state: { over: shownPath(), steps: 1, page: false } };
    if (stepped)
      return { push: true, state: { over: state?.over ?? null, steps: (state?.steps ?? 0) + (state?.over == null ? 0 : 1), page: true } };
    return { push: false, state };
  }
  return {
    next(stepped = false) {
      const mode = step(stepped);
      keep(mode.state?.over);
      return mode;
    },
    moved() {
      open = getPanel();
      keep(host.history?.state?.over);
    },
  };
}

/**
 * The path of the place that stood under a panel when the page was reloaded with it open: null when the page was opened in any
 * other way, or at another panel's address.
 *
 * @param {string} panel The panel the page's address names.
 * @param {object} [options]
 * @param {string} [options.key='panel-under'] The session storage key `createPanelHistory` was given.
 * @param {object} [options.host=globalThis] Host exposing `performance` and `sessionStorage`.
 * @returns {string | null}
 */
export function pathUnderPanel(panel, { key = 'panel-under', host = globalThis } = {}) {
  try {
    if (host.performance.getEntriesByType('navigation')[0]?.type !== 'reload') return null;
    const kept = JSON.parse(host.sessionStorage.getItem(key));
    return (kept?.panel === panel && kept.over) || null;
  } catch {
    return null;
  }
}
