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
