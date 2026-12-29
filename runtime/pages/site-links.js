/**
 * Opens the links of a page to other pages of its site in place, without loading anything anew: a click on "Events" over a title opens the
 * events there, and "back" returns to it.
 *
 * ```js
 * document.body.onclick = openSiteLinks({ base: '/haven/', isPage: path => path === 'events', open: path => console.log('opens', path) });
 * ```
 *
 * @level page
 * @need links that open over the page that shows, with an address of their own
 * @module
 */
import { withAskedQuality } from '../device/quality-store.js';

/**
 * @param {object} options
 * @param {string} options.base The path the site stands at, with a slash at its end.
 * @param {(path: string) => boolean} options.isPage Whether an address within the site, without the `base`, can be opened in place; any other link is
 *   followed by the browser.
 * @param {(path: string) => void} options.open Opens it; its address stands in the address bar by then.
 * @param {() => boolean} [options.isOpenTo] Whether links are opened in place now.
 * @param {(path: string) => string} [options.titleOf] The page's title while it is open, as a cold open of its address names it.
 * @param {Window} [options.page]
 * @returns {(event: MouseEvent) => void} For a click on whatever holds the links. One that asks for a new tab or a new window is the browser's.
 */
export function openSiteLinks({ base, isPage, open, isOpenTo = () => true, titleOf, page = globalThis }) {
  return function follow(event) {
    const link = event.target.closest('a[href]');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !isOpenTo()) return;
    const url = new URL(link.href, page.location.href);
    if (url.origin !== page.location.origin || !url.pathname.startsWith(base)) return;
    const path = url.pathname.slice(base.length).replace(/\/$/, '');
    if (!path || !isPage(path)) return;
    event.preventDefault();
    page.history.pushState(null, '', withAskedQuality(url.pathname, page.location));
    if (titleOf) page.document.title = titleOf(path);
    open(path);
  };
}
