/**
 * The address of what a wiki shows, for a page that has no router of its own: `#wiki/shop/corner-bakery` behind the page's address, so that a
 * link leads to an article, the browser's back button to the one before, and no server has to know of it. With `base` the addresses are plain
 * ones (`/town/wiki/shop/corner-bakery/`), for a site that has a file at each (scripts/wiki-pages.mjs writes them).
 *
 * A world with a router (runtime/pages/url-router.js) gives `createWiki` an object of its own with the same three functions.
 * @module
 *
 * ```js
 * const address = createWikiAddress({ onMove() {}, owns: () => true });
 * ```
 *
 * @level page
 * @need a link that opens an article of my world's wiki
 */

import { withAskedQuality } from '../device/quality-store.js';
import { decodeRouteSegment } from '../pages/url-router.js';

/**
 * @typedef {object} WikiAddress
 * @property {(path: string) => string} href A page's address, as a link has it.
 * @property {(path: string | null, step: boolean) => void} shown Told what is shown now (null once the wiki is shut), and whether that is a new
 *   step for the browser's back button.
 * @property {() => boolean} back Goes to the article this one was opened from; false when there is none.
 */

/**
 * Makes it.
 *
 * @param {object} options
 * @param {(path: string | null) => void} options.onMove Told where the browser's back and forward buttons lead: an address of the wiki, or null
 *   for the page without it.
 * @param {(path: string) => boolean} options.owns Whether an address is one of the wiki's.
 * @param {string | null} [options.base=null] The site's own path, ending in `/`, for plain addresses.
 * @param {object} [options.host=globalThis] Has `location`, `history` and `addEventListener`.
 * @returns {WikiAddress & { current: () => string | null, dispose: () => void }} `current` is the wiki's address that the page is at now.
 */
export function createWikiAddress({ onMove, owns, base = null, host = globalThis }) {
  const { location, history } = host;
  const kept = path => withAskedQuality(path, location); // a quality named in the page's own address stays in the next
  const without = () => (base === null ? alone : kept(base));
  const alone = location.pathname + (location.search ?? ''); // the page with the wiki shut
  const href = path => (base === null ? '#' + path : kept(`${base}${path}/`));

  function current() {
    const path = decodeRouteSegment(base === null ? location.hash.slice(1) : location.pathname.slice(base.length).replace(/\/$/, ''));
    return owns(path) ? path : null;
  }
  const moved = () => onMove(current());
  host.addEventListener('popstate', moved);

  return {
    href,
    current,
    shown(path, step) {
      if (path === current()) return;
      const depth = history.state?.wiki ?? 0;
      const to = path === null ? without() : href(path);
      if (step) history.pushState(path === null ? null : { wiki: depth + 1 }, '', to);
      else history.replaceState(path === null ? null : { wiki: Math.max(depth, 1) }, '', to);
    },
    back() {
      if (!(history.state?.wiki > 1)) return false;
      history.back();
      return true;
    },
    dispose: () => host.removeEventListener('popstate', moved),
  };
}
