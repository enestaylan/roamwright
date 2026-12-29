/**
 * Browser URL address bar and history router for explorable worlds: normalises paths under a site
 * base folder, consumes `?r=<path>` fallback redirects, parses slugged route segments, defers deep
 * link arrival behind a settle window, keeps `history` and `document.title` synchronized with the
 * active view, and handles browser Back/Forward navigation. Worker-safe: host objects enter via parameters.
 *
 * ```js
 * const to = parseRoutePath('location/the-old-mill');
 * console.log(to.kind, to.id, to.is('old-mill')); // 'location' 'the-old-mill' true
 * ```
 *
 * @level world
 * @need an address for each place, that the browser's Back and Forward follow
 * @module
 */
import { withAskedQuality } from '../device/quality-store.js';

/**
 * Collapses consecutive slashes so a typed path beginning with `//` is never read as a host.
 *
 * @param {string} path
 * @returns {string}
 */
export function normalizeSlash(path) {
  return path.replace(/\/{2,}/g, '/');
}

/**
 * Default URL slugifier: lowercases ASCII text and replaces non-alphanumeric runs with hyphens.
 *
 * @param {string} text
 * @returns {string}
 */
export function defaultSlug(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Decodes one route segment, leaving a malformed escape as literal text so a bad address cannot stop the page.
 *
 * @param {string} segment Raw URL segment (query fallback paths have already been query-decoded).
 * @returns {string}
 */
export function decodeRouteSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Splits a route path such as `'location/harbour-gate'` or `'wiki/places/watchtower'` into its
 * `kind`, decoded slugged `id`, optional `term`, raw segment, and a matcher `is(id, ...names)`
 * that tolerates an omitted leading `'the-'`.
 *
 * @param {string} path
 * @param {(text: string) => string} [slugFn=defaultSlug]
 * @returns {{ kind: string | undefined, raw: string, id: string, term: string | undefined,
 *   is: (candidateId: string, ...names: Array<string | undefined>) => boolean }}
 */
export function parseRoutePath(path, slugFn = defaultSlug) {
  const [kind, raw = '', term] = path.split('/').filter(Boolean);
  const id = slugFn(decodeRouteSegment(raw));
  return {
    kind,
    raw,
    id,
    term,
    is: (candidateId, ...names) => names.some(n => n && [id, 'the-' + id].includes(slugFn(n))) || candidateId === raw,
  };
}

/**
 * Creates a URL address-bar and browser-history synchroniser for a single-page world.
 *
 * @param {object} options
 * @param {string} options.basePath Site base pathname (for example `'/'` or `'/world/'`).
 * @param {(path: string) => string} [options.addressOf] The whole address of a relative path; behind the base, with the quality the page's own address names, unless given.
 * @param {() => boolean} options.isActive Returns true when the world is running (e.g. play or scene mode).
 * @param {() => boolean} [options.isTransitioning] Returns true while a fade/cut is active so the address bar waits.
 * @param {() => string} options.getCurrentPath Computes the canonical relative path for what is currently on screen.
 * @param {(path: string) => void} options.onNavigate Navigates the world to a relative path.
 * @param {(path: string) => string} options.getTitle Formats `document.title` for a relative path.
 * @param {(path: string) => void} [options.onPopState] Handles browser Back/Forward navigation.
 * @param {(path: string) => boolean} [options.shouldCutToBlack] Return true for deep-link paths that should hide the opening view before arrival.
 * @param {() => void} [options.onCutToBlack] Called before navigating to a path where `shouldCutToBlack` is true.
 * @param {() => { push: boolean, state: any }} [options.consumeHistoryMode] Returns whether the next update should `pushState` instead of `replaceState`, and the state object to record.
 * @param {number} [options.arrivalMs=400] Delay in milliseconds after world entry before following a deep link.
 * @param {number} [options.settleMs=2600] Milliseconds after deep-link dispatch during which the address bar is held steady.
 * @param {number} [options.pollMs=250] Milliseconds between address-bar sync polls.
 * @param {object} [options.host=globalThis] Host exposing `location`, `history`, `document`, `window`, `performance`, `setInterval`, `clearInterval`, `setTimeout`.
 * @returns {{ startPath: string | null, forgetAddress: () => void, shownPath: () => string,
 *   start: (crossing?: boolean) => () => void, follow: (path: string, options?: { afterArrival?: boolean }) => void,
 *   sync: () => void, isArriving: () => boolean }}
 *   `follow(path)` goes to `path` at once and holds the address bar on it for the settle window (a page shown before any world
 *   is entered); with `afterArrival` it is followed as a deep link is, on the first active poll after the arrival delay.
 *   `sync()` writes the address bar now for what is shown, as the poll would on its next tick: call it after a click changed the
 *   view at once (a page opened from a panel), so the address changes in the same task as the view. A settle window does not
 *   delay it and runs on; a deep link still to arrive, or a world not active, leaves the address as it is.
 *   `isArriving()` tells whether a deep link is still to be followed: what is measured in the world waits until it has been.
 */
export function createUrlRouter({
  basePath,
  addressOf = null,
  isActive,
  isTransitioning = () => false,
  getCurrentPath,
  onNavigate,
  getTitle,
  onPopState,
  shouldCutToBlack = () => false,
  onCutToBlack = () => {},
  consumeHistoryMode = () => ({ push: false, state: null }),
  arrivalMs = 400,
  settleMs = 2600,
  pollMs = 250,
  host = globalThis,
}) {
  const loc = host.location;
  const hist = host.history;
  const doc = host.document;
  const win = host.window ?? host;
  const perf = host.performance ?? globalThis.performance;

  const base = normalizeSlash(basePath),
    at = addressOf ?? (path => withAskedQuality(state.base + path, loc)); // the address of a path: a quality named in the page's own stays
  const opened = normalizeSlash(loc?.pathname ?? '/');
  const here = opened.startsWith(base) ? opened.slice(base.length).replace(/\/+$|^index\.html$/, '') : '';
  const queryPath = loc ? new URLSearchParams(loc.search).get('r') : null;
  const state = {
    base,
    shown: null,
    heldUntil: 0,
    pending: queryPath ?? (here || null),
    arriving: false, // a deep link taken up, in its delay before it is followed
  };
  if (state.pending && hist?.replaceState) {
    hist.replaceState(null, '', at(state.pending.replace(/^\/+/, '')));
  }
  const startPath = state.pending;

  function forgetAddress() {
    state.pending = null;
    hist?.replaceState?.(null, '', at(''));
  }

  function shownPath() {
    const pathname = loc?.pathname ?? '';
    return pathname.startsWith(state.base) ? pathname.slice(state.base.length).replace(/\/+$/, '') : '';
  }

  function start(crossing = false) {
    if (crossing) state.pending = null;
    const interval = host.setInterval(() => {
      if (!isActive()) return;
      if (state.pending !== null) {
        const path = state.pending;
        state.pending = null;
        if (path) {
          if (shouldCutToBlack(path)) onCutToBlack();
          state.heldUntil = perf.now() + arrivalMs + settleMs;
          state.arriving = true;
          host.setTimeout(() => {
            state.arriving = false;
            onNavigate(path);
          }, arrivalMs);
        }
        return;
      }
      if (perf.now() < state.heldUntil || isTransitioning()) return;
      write();
    }, pollMs);

    const handlePop = () => {
      const path = shownPath();
      state.shown = path;
      if (doc) doc.title = getTitle(path);
      onPopState?.(path);
    };
    win?.addEventListener?.('popstate', handlePop);

    return () => {
      host.clearInterval(interval);
      win?.removeEventListener?.('popstate', handlePop);
    };
  }

  function follow(path, { afterArrival = false } = {}) {
    if (afterArrival) {
      state.pending = path;
      return;
    }
    state.pending = null;
    if (shouldCutToBlack(path)) onCutToBlack();
    state.heldUntil = perf.now() + settleMs;
    onNavigate(path);
  }

  // Writes what is shown unless the address bar already holds it: a new step of history when the next update is one.
  function write() {
    const path = getCurrentPath();
    const mode = consumeHistoryMode();
    if (path === state.shown) return;
    state.shown = path;
    if (mode.push) hist?.pushState?.(mode.state, '', at(path));
    else hist?.replaceState?.(mode.state, '', at(path));
    if (doc) doc.title = getTitle(path);
  }

  // For a view a click changed at once: written in the same task as the view, not on the poll's next tick nor after a settle
  // window (which runs on). A deep link still to arrive is left to arrive.
  function sync() {
    if (!isActive() || state.pending !== null) return;
    write();
  }

  const isArriving = () => state.pending !== null || state.arriving;

  return { startPath, forgetAddress, shownPath, start, follow, sync, isArriving };
}
