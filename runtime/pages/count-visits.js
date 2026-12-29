/**
 * Counts who comes to a published page, with Google Analytics. Several worlds of one site share one measurement id: each visit says
 * which world it was in, so that their figures stand apart in every report ("Content group").
 *
 * ```js
 * import { countVisits } from 'roamwright/runtime/pages/count-visits.js';
 *
 * countVisits({ id: 'G-0000000000', origin: 'https://example.com', world: 'Millbrook' }); // the script for the page's <head>
 * ```
 *
 * @module
 * @level page
 * @need know how many people come to a world, and from where
 */

/**
 * The script that counts a visit, for the head of a page; empty without an `id`. It counts on the published site alone: a page opened
 * from a disk, on a local server or by a test's browser counts nobody and asks Google for nothing.
 * @param {object} config
 * @param {string} [config.id] The measurement id of the site (`G-…`).
 * @param {string} config.origin The published site (`https://example.com`).
 * @param {string} [config.world] The world's name: told as the content group of each visit.
 * @returns {string} The `<script>` element.
 */
export function countVisits({ id, origin, world }) {
  if (!id) return '';
  const word = value => JSON.stringify(value).replaceAll('<', '\\u003c');
  return (
    `<script>if(!navigator.webdriver&&location.origin===${JSON.stringify(new URL(origin).origin)}){` +
    `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());` +
    // (Google leaves the group out of the page view that `config` sends by itself)
    `gtag('config',${word(id)},{send_page_view:false});gtag('event','page_view',${word(world ? { content_group: world } : {})});const t=document.createElement('script');t.async=true;` +
    `t.src='https://www.googletagmanager.com/gtag/js?id='+${JSON.stringify(encodeURIComponent(id))};document.head.appendChild(t)}</script>`
  );
}
