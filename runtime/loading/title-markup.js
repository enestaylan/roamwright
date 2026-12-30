/**
 * The title page as text and one style: the world's name with a line over it and one under it, the parts it has in a numbered column, the
 * ways in, its search, what is to be credited, the keys, and the bar that tells how far the world has come. A build writes it into the page,
 * where it is seen before any script has run and read by a search engine; `layTitle` writes the same into a page that has none.
 *
 * ```js
 * import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';
 *
 * const markup = titleHtml({ name: 'Haven', sub: 'A small town by the water', ways: [{ id: 'enter', name: 'Enter' }] });
 * ```
 *
 * Its style is `title-style.js`'s.
 *
 * @module
 * @level page
 * @need a title page in the page's own markup, there before any script
 */
import { checkRows } from '../kinds/check-rows.js';
import { escapeHtml } from '../pages/html-text.js';
import { joinSingleKeys } from '../pages/key-guide.js';
import { PAGE_ICONS, iconHtml } from '../pages/page-buttons.js';
import { loadingBarHtml } from './loading-page.js';

/** Where a build of the site writes the card of an address: `pageCard` takes its place. */
export const PAGE_CARD_PLACE = '<section id="t-route" class="tt-card" hidden></section>';

/** One piece of a paragraph: text, the name of a work, or a link. */
function pieceHtml(piece) {
  if (typeof piece === 'string') return escapeHtml(piece);
  if (piece?.work) return `<cite>${escapeHtml(piece.work)}</cite>`;
  if (piece?.name && piece.href) return `<a href="${escapeHtml(piece.href)}">${escapeHtml(piece.name)}</a>`;
  throw new TypeError(`titleHtml: a credit is text, { work } or { name, href } (it is ${JSON.stringify(piece)})`);
}

/** Everything there is to credit, behind one line. */
const creditsHtml = ({ line, open, paragraphs }) => `<details id="t-credit" class="tt-credit">
    <summary>${escapeHtml(line)} · <u>${escapeHtml(open)}</u></summary>
    <div id="t-credits" class="tt-credits">
${paragraphs.map(pieces => `      <p>${pieces.map(pieceHtml).join('')}</p>\n`).join('')}    </div>
  </details>`;

/** The world's name, the line under it, and the parts it has. */
const nameHtml = ({ name, sub, parts }) =>
  `<h1 class="tt-name">${escapeHtml(name)}` +
  (sub || parts.length
    ? `<em><span class="tt-sub">${escapeHtml(sub)}</span>` +
      `${parts.length ? `<span id="t-books" class="tt-parts">${parts.map(part => `<span>${escapeHtml(part)}</span>`).join('')}</span>` : ''}</em>`
    : '') +
  '</h1>';

/** The page that shows a title's `tall` picture, as a media query. */
export const UPRIGHT = '(max-aspect-ratio: 3/4)'; // a phone held upright, on which a wide picture shows but a strip of itself

/** The size of a title's picture, and of the `sharp` one that a screen of more dots takes in its place, in pixels. */
export const PICTURE_WIDTHS = { usual: 1920, sharp: 3840 };

// The picture covers the page: where that is narrower than 16 to 9 it is drawn wider than the page is.
const SHARP_SIZES = 'max(100vw, 177.8vh)';

const sharpHtml = ({ src, sharp }) =>
  sharp ? ` srcset="${escapeHtml(`${src} ${PICTURE_WIDTHS.usual}w, ${sharp} ${PICTURE_WIDTHS.sharp}w`)}" sizes="${SHARP_SIZES}"` : '';

/** The picture behind the words, the first thing a page asks for. */
const pictureHtml = ({ src, sharp = '', tall = null }) =>
  `<div class="tt-picture" aria-hidden="true"><picture>${tall ? `<source media="${UPRIGHT}" srcset="${escapeHtml(tall.src)}" />` : ''}<img${sharpHtml({ src, sharp })} src="${escapeHtml(src)}" alt="" fetchpriority="high" /></picture></div>`;

/** One way in: the button that leads there. */
const wayHtml = ({ name, id, value }) =>
  `<button type="button" class="tt-way"${id ? ` id="${escapeHtml(id)}"` : ''}${value ? ` data-way="${escapeHtml(value)}"` : ''}>${escapeHtml(name)}</button>`;

/**
 * The keys and what they do, as the two columns of `.tt-hints`.
 *
 * @param {ReadonlyArray<readonly [string, string]>} lines
 * @returns {string}
 */
export const linesHtml = lines => lines.map(([keys, does]) => `<b>${escapeHtml(keys)}</b><span>${escapeHtml(does)}</span>`).join('');

/**
 * The title as HTML. Its parts have the ids a page's scripts find them by: `title`, `t-sky` (its canvas), `t-books` (the column),
 * `t-updated`, `t-route` (the card of an address), `t-enter` (the ways), `t-search`, `t-credit`, `load`, `load-text`, `load-bar` (the bar)
 * and `hints`.
 *
 * @param {object} options
 * @param {string} options.name The world's name.
 * @param {string} [options.over=''] A small line over it.
 * @param {string} [options.sub=''] A line under it.
 * @param {ReadonlyArray<string>} [options.parts=[]] What the world is made of (books, islands, chapters), in a numbered column at the page's edge.
 * @param {string} [options.updated=''] What stands before the time of the build (`Last updated`), which the build writes in; without it no time is told.
 * @param {boolean} [options.card=false] Whether an address's card has a place (a site of many pages).
 * @param {ReadonlyArray<{ name: string, id?: string, value?: string }>} [options.ways=[]] The ways in; `value` is what the page's scripts tell them
 *   apart by (`data-way`).
 * @param {{ name: string, note?: string } | null} [options.search=null] The button that opens the search over the title.
 * @param {{ line: string, open: string, paragraphs: ReadonlyArray<ReadonlyArray<string | { work: string } | { name: string, href: string }>> } | null}
 *   [options.credits=null] A line that says what the world is after, the word that opens the rest, and the rest: each paragraph pieces of
 *   text, names of works and links.
 * @param {ReadonlyArray<readonly [string, string]>} [options.hints=[]] Lines in the title's own words of the keys and what they do.
 * @param {ReadonlyArray<readonly [string, string]>} [options.keys=[]] In their place the rows that the page's corner tells (`createKeyGuide`), joined as
 *   there.
 * @param {ReadonlyArray<{ name: string, href: string }>} [options.links=[]] Smaller links under the ways.
 * @param {boolean} [options.canvas=true] Whether there is a canvas behind the words, for a backdrop.
 * @param {{ src: string, sharp?: string } | null} [options.picture=null] A picture behind the words, by its address beside the page, and a `sharp` one, twice as wide, for a screen that can show it.
 * @param {boolean | string} [options.bar=true] Whether the loading bar stands in the column; as a text, what it says before the first step.
 * @returns {string}
 */
export function titleHtml({
  name,
  over = '',
  sub = '',
  parts = [],
  updated = '',
  card = false,
  ways = [],
  search = null,
  credits = null,
  hints = [],
  keys = [],
  links = [],
  canvas = true,
  picture = null,
  bar = true,
}) {
  checkRows('titleHtml', 'ways', ways, { name: 'text', 'id?': 'text', 'value?': 'text' });
  checkRows('titleHtml', 'links', links, { name: 'text', href: 'text' });
  if (picture) checkRows('titleHtml', 'picture', [picture], { src: 'text', 'sharp?': 'text', 'from?': 'any' });
  const lines = [
    canvas && '<canvas id="t-sky" aria-hidden="true"></canvas>',
    picture && pictureHtml(picture),
    over && `<div class="tt-over">${escapeHtml(over)}</div>`,
    nameHtml({ name, sub, parts }),
    updated && `<p id="t-updated" class="tt-updated">${escapeHtml(updated)} <time datetime="@build:updated-iso">@build:updated</time></p>`,
    card && PAGE_CARD_PLACE,
    `<div id="t-enter" class="tt-ways"${ways.length || search ? '' : ' hidden'}>${ways.map(wayHtml).join('')}${
      search
        ? `<button type="button" id="t-search" class="tt-search" title="${escapeHtml(search.note ?? search.name)}">` +
          `${iconHtml(PAGE_ICONS.search)}${escapeHtml(search.name)}</button>`
        : ''
    }</div>`,
    credits && creditsHtml(credits),
    bar && loadingBarHtml({ inline: true, text: bar === true ? '' : bar }),
    links.length &&
      `<div class="tt-links">${links.map(link => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.name)}</a>`).join('')}</div>`,
    (hints.length || keys.length) &&
      `<div id="hints" class="tt-hints${hints.length ? '' : ' tt-keys'}">${linesHtml(hints.length ? hints : joinSingleKeys(keys))}</div>`,
  ];
  return `<div id="title" class="tt-page">\n${lines
    .filter(Boolean)
    .map(line => `  ${line}\n`)
    .join('')}</div>\n`;
}
