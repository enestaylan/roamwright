/**
 * Lays a world's title over its page: the words, their style and the bar that tells how far the world has come. A build of the site writes
 * the same into the page itself (`scripts/make-pages.mjs`), where it is seen with the page's first bytes; there `layTitle` only finds it.
 *
 * ```js
 * import { layTitle } from 'roamwright/runtime/loading/lay-title.js';
 *
 * const title = layTitle({ name: 'Haven', sub: 'A small town by the water', theme: { accent: '#ffb25a' } });
 * title.querySelector('.ld-bar span').textContent; // 'Opening the page'
 * ```
 *
 * @module
 * @level page
 */
import { PAGE_BASE_CSS } from '../pages/page-base.js';
import { addPageStyle, themeRule } from '../pages/page-theme.js';
import { titleLight } from './title-lights.js';
import { titleHtml } from './title-markup.js';
import { TITLE_CSS } from './title-style.js';

/** What a title says unless its world does: the keys that lead about in it, and what stands on the bar before the first step. */
export const TITLE_WORDS = Object.freeze({
  opening: 'Opening the page',
  hints: Object.freeze([
    Object.freeze(['WASD + mouse', 'walk and look']),
    Object.freeze(['F · Shift · Space / Q', 'fly or walk · faster · rise / sink']),
    Object.freeze(['M · / · O', 'map · search · settings']),
  ]),
});

/**
 * A title as text, for the page's head and for its body.
 *
 * @param {object} title What `titleHtml` takes, but for its `bar` and `canvas`, and:
 * @param {ReadonlyArray<readonly [string, string]>} [title.hints=TITLE_WORDS.hints] The keys and what they do, line by line.
 * @param {string} [title.opening] What the bar says until the world tells its first step.
 * @param {'day' | 'night'} [title.light='day'] The light its words are read in (`TITLE_LIGHTS`): dark on a bright sky, or bright on a dark one.
 * @param {Partial<typeof import('../pages/page-theme.js').PAGE_THEME>} [title.theme={}] The title's own colours and letters over the light's.
 * @param {Record<string, string>} [title.look={}] Its other custom properties, by their full names (`--tt-ground`, `title-style.js`).
 * @param {any} [title.backdrop] Its background (`openTitle`): the colours of its sky are the ground until it is drawn; with `false` there is
 *   no canvas for one.
 * @returns {{ html: string, styles: Array<[string, string]> }} `styles`: each style sheet with the id it goes by, in the order they stand.
 */
export function titleText({
  opening = TITLE_WORDS.opening,
  light = 'day',
  theme = {},
  look = {},
  hints = TITLE_WORDS.hints,
  backdrop = {},
  ...title
}) {
  const lit = titleLight(light),
    sky = backdrop?.layers?.find?.(layer => layer.kind === 'sky')?.stops,
    ground = sky && { '--tt-ground': `linear-gradient(${sky.map(([at, colour]) => `${colour} ${at * 100}%`).join(', ')})` };
  return {
    html: titleHtml({ ...title, hints, bar: opening, canvas: !!backdrop }),
    styles: [
      ['pg-style', PAGE_BASE_CSS],
      ['tt-style', TITLE_CSS],
      ['tt-own', themeRule('.tt-page', { ...lit.theme, ...theme }, { ...lit.look, ...ground, ...look })],
    ],
  };
}

/**
 * Finds the title that stands in the page, or lays one.
 *
 * @param {object} title As {@link titleText} takes it.
 * @param {Document} [doc]
 * @returns {HTMLElement}
 */
export function layTitle(title, doc = globalThis.document) {
  const standing = doc.querySelector('.tt-page');
  if (standing) return standing;
  const { html, styles } = titleText(title);
  for (const [id, css] of styles.reverse()) addPageStyle(doc, id, css); // each goes before the last
  doc.body.insertAdjacentHTML('beforeend', html);
  return doc.querySelector('.tt-page');
}
