/**
 * The small picture on a page's tab: drawn, and written into the page as a data address, so that a browser asks the server for none.
 *
 * ```js
 * import { tabIconLink, tabIcon } from 'roamwright/runtime/pages/tab-icon.js';
 *
 * const link = tabIconLink(tabIcon('tower', { ground: '#1d3b4f', ink: '#ffd577' })); // for a page's head
 * ```
 *
 * @level part
 * @need a picture on the browser's tab for a page or a world
 * @module
 */
import { escapeHtml } from './html-text.js';

/** The drawings, each in a square of 32 whose lower half may be land. */
export const TAB_ICONS = Object.freeze({
  hills: '<circle cx="21.5" cy="11" r="4.5"/><path d="M0 25 10 13l7 8 4-4 11 10v5H0z"/>',
  tower: '<path d="M16 3l5 8h-1.5v3H22v3h-1.5l1.5 10h4v2H6v-2h4l1.5-10H10v-3h2.5v-3H11z"/>',
  tree: '<path d="M16 4a7 7 0 0 1 6.8 8.7A5.5 5.5 0 0 1 21 23h-3.500v6h-3v-6H11a5.5 5.5 0 0 1-1.8-10.3A7 7 0 0 1 16 4z"/>',
  skyline: '<path d="M3 29V17h5v-6h5v7h2V4h2V2h1v2h2v11h3V9h5v20z"/>',
  houses: '<path d="M3 28V17l6-6 6 6v11h-4v-5H8v5zM17 28V13l6-7 6 7v15h-4v-6h-4v6z"/>',
});

/**
 * A page's icon as a data address.
 *
 * @param {keyof typeof TAB_ICONS | string} [icon='hills'] One of {@link TAB_ICONS}, SVG shapes of the page's own for a square of 32, or an address, which is
 *   taken as it is.
 * @param {object} [options]
 * @param {string} [options.ground='#23383b'] The colour of the square.
 * @param {string} [options.ink='#ffd577'] The colour of what is drawn on it.
 * @returns {string}
 */
export function tabIcon(icon = 'hills', { ground = '#23383b', ink = '#ffd577' } = {}) {
  const drawn = TAB_ICONS[icon] ?? icon;
  if (!drawn.startsWith('<')) return drawn;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${ground}"/><g fill="${ink}">${drawn}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * The tag for a page's head.
 *
 * @param {string} [address] What {@link tabIcon} gave.
 * @returns {string}
 */
export const tabIconLink = (address = tabIcon()) => `<link rel="icon" href="${escapeHtml(address)}">`;

/** Finds the icon that a page's markup has already. */
export const HAS_TAB_ICON = /<link\b[^>]*\brel="icon"/;

/**
 * Gives a page its icon, unless it has one.
 *
 * @param {Document} doc
 * @param {string} [address] What {@link tabIcon} gave.
 */
export function addTabIcon(doc, address = tabIcon()) {
  if (!doc.querySelector('link[rel="icon"]')) doc.head.append(Object.assign(doc.createElement('link'), { rel: 'icon', href: address }));
}
