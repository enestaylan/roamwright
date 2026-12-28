/**
 * What a published page says of itself to a search engine and to whoever is sent its address: its title and description, its one
 * address, its card with a picture, and the same facts as structured data.
 *
 * ```js
 * import { pageHead, describePage } from 'roamwright/runtime/pages/page-head.js';
 *
 * pageHead({
 *   title: 'The Mill · Millbrook',
 *   description: describePage('A mill.', 'A mill. It grinds the corn of four farms.'),
 *   url: 'https://example.com/town/the-mill/',
 *   siteName: 'Millbrook',
 * }); // the tags for the page's <head>
 * ```
 *
 * @module
 * @level page
 * @need pages that a search engine finds and describes
 */

import { escapeHtml } from './html-text.js';

/** So many letters of a description a search result shows, about, on a desk. */
export const DESCRIPTION_LETTERS = 160;
// The least part of the room a whole sentence must fill to be kept without the cut one after it.
const SENTENCE_FILLS = 0.45;

/**
 * Clips a description to at most `max` characters: after its last whole sentence where that fills enough of the room, else at a
 * word, with an ellipsis.
 *
 * @param {string} s
 * @param {number} [max=160]
 * @returns {string}
 */
export function clipDescription(s, max = DESCRIPTION_LETTERS) {
  if (s.length <= max) return s;
  const whole = [...s.slice(0, max + 1).matchAll(/[.!?][’”"')]*(?=\s)/g)].at(-1);
  const end = whole ? whole.index + whole[0].length : 0;
  if (end >= max * SENTENCE_FILLS) return s.slice(0, end);
  return s.slice(0, s.lastIndexOf(' ', max - 1)).replace(/[,;:.]$/, '') + '…';
}

const sentencesOf = text =>
  [...text.matchAll(/\S.*?(?:[.!?][’”"')]*(?=\s|$)|$)/gs)].map(([sentence]) => sentence.replace(/\s+/g, ' ').trim());

/**
 * A page's description: its own line, and where that is short the first sentences of its text: whole ones that still fit, or
 * the start of a long one where too little would be said without it. No sentence is said twice, though line and text both have it.
 *
 * @param {string} line The page's own line.
 * @param {string} [text=''] The page's text.
 * @param {number} [max=160]
 * @returns {string}
 */
export function describePage(line, text = '', max = DESCRIPTION_LETTERS) {
  const own = [...new Set(sentencesOf(line))];
  let said = clipDescription(own.join(' '), max);
  if (said !== own.join(' ')) return said;
  const told = new Set(own.map(sentence => sentence.replace(/[.!?]$/, '')));
  for (const sentence of sentencesOf(text)) {
    if (told.has(sentence.replace(/[.!?]$/, ''))) continue;
    const joined = `${said}${/[.!?…][’”"')]*$/.test(said) || !said ? '' : '.'} ${sentence}`.trim();
    if (joined.length > max) return said.length < max * SENTENCE_FILLS ? clipDescription(joined, max) : said;
    said = joined;
  }
  return said;
}

/**
 * The way to a page as structured data. Every step but the last needs an address.
 *
 * @param {Array<{ name: string, url: string }>} steps From the site's first page to this one.
 * @returns {object} A `BreadcrumbList`.
 */
export const breadcrumbs = steps => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(({ name, url }, i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
});

/**
 * The head tags of one published page.
 *
 * @param {object} page
 * @param {string} page.title
 * @param {string} page.description
 * @param {string | null} [page.url=null] The page's one address, whole: other addresses that show it name this one too.
 * @param {string} page.siteName
 * @param {{ url: string, width: number, height: number, alt: string } | null} [page.image=null] The picture of the page's card.
 * @param {object[]} [page.data=[]] Structured data: schema.org nodes, without their context.
 * @param {boolean} [page.listed=true] `false` keeps the page out of search engines, its links still followed.
 * @returns {string}
 */
export function pageHead({ title, description, url = null, siteName, image = null, data = [], listed = true }) {
  const meta = (key, name, content) => `<meta ${key}="${name}" content="${escapeHtml(content)}">`;
  return [
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    ...(url ? [`<link rel="canonical" href="${escapeHtml(url)}">`] : []),
    ...(listed ? [] : [meta('name', 'robots', 'noindex, follow')]),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', siteName),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    ...(url ? [meta('property', 'og:url', url)] : []),
    ...(image
      ? [
          meta('property', 'og:image', image.url),
          meta('property', 'og:image:width', image.width),
          meta('property', 'og:image:height', image.height),
          meta('property', 'og:image:alt', image.alt),
        ]
      : []),
    meta('name', 'twitter:card', image && image.width >= 1.5 * image.height ? 'summary_large_image' : 'summary'),
    ...(data.length
      ? [
          `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replace(/</g, '\\u003c')}</script>`,
        ]
      : []),
  ].join('');
}
