/**
 * Text made safe to stand in HTML, for every page that is put together as a string (a wiki, a graph's card, a static page), so that a name
 * with a sign in it neither breaks the page nor runs as code.
 * @module
 *
 * ```js
 * const safe = escapeHtml('Salt & Rope <inn>');
 * ```
 *
 * @level matter
 * @need a name with brackets or an ampersand in it put safely into a page
 */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/**
 * Escapes `&`, `<`, `>` and `"`, for text and for attributes in double quotes.
 *
 * @param {unknown} text Read as a string.
 * @returns {string}
 */
export function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, sign => ESCAPES[sign]);
}

/**
 * Gives each picture of a `srcset` another address and leaves what is said of its size.
 *
 * ```js
 * import { mapPictureSet } from 'roamwright/runtime/pages/html-text.js';
 *
 * mapPictureSet('./a.webp 1920w, ./b.webp 3840w', address => `/town/${address.slice(2)}`); // '/town/a.webp 1920w, /town/b.webp 3840w'
 * ```
 *
 * @param {string} set As a page writes it.
 * @param {(address: string) => string} each
 * @returns {string}
 */
export const mapPictureSet = (set, each) =>
  set
    .split(/,\s+/)
    .map(row => row.trim().replace(/^\S+/, each))
    .join(', ');
