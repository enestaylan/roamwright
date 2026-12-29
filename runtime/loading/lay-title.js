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
import { addTabIcon, tabIcon } from '../pages/tab-icon.js';
import { addPageStyle, themeRule } from '../pages/page-theme.js';
import { PAGE_KEYS, WALK_AND_FLY_KEYS } from '../pages/key-guide.js';
import { titleLight } from './title-lights.js';
import { titleHtml } from './title-markup.js';
import { TITLE_CSS } from './title-style.js';

/** What a title says unless its world does: what stands on the bar first, the button of its search, and the keys that lead about in it, the rows of the page's corner in a world that
 * leaves nothing out, so that the list does not grow under the visitor's eyes when the world tells its own. */
export const TITLE_WORDS = Object.freeze({
  opening: 'Opening the page',
  search: Object.freeze({ name: 'Search', note: 'Search the world (/)' }),
  keys: Object.freeze([...WALK_AND_FLY_KEYS, PAGE_KEYS.day, PAGE_KEYS.map, PAGE_KEYS.search, PAGE_KEYS.settings, PAGE_KEYS.numbers]),
});

/**
 * A title as text, for the page's head and for its body.
 *
 * @param {object} title What `titleHtml` takes, but for its `bar` and `canvas`, and:
 * @param {ReadonlyArray<readonly [string, string]>} [title.hints] Lines of its own in place of the keys; an empty list for none.
 * @param {ReadonlyArray<readonly [string, string]>} [title.keys=TITLE_WORDS.keys] The rows of the page's corner, until the world tells its own.
 * @param {{ name: string, note?: string } | null} [title.search=TITLE_WORDS.search] The button of its search; null for a world that has none.
 * @param {string} [title.opening] What the bar says until the world tells its first step.
 * @param {'day' | 'night'} [title.light='day'] The light its words are read in (`TITLE_LIGHTS`): dark on a bright sky, or bright on a dark one.
 * @param {Partial<typeof import('../pages/page-theme.js').PAGE_THEME>} [title.theme={}] The title's own colours and letters over the light's.
 * @param {Record<string, string>} [title.look={}] Its other custom properties, by their full names (`--tt-ground`, `title-style.js`).
 * @param {any} [title.backdrop] Its background (`openTitle`): the colours of its sky are the ground until it is drawn; with `false` there is
 *   no canvas for one.
 * @param {{ src: string, tall?: { src: string } } | null} [title.picture] A picture of the world in the canvas's place, by its address
 *   beside the page, and a `tall` one for a page that stands upright, as a phone's does, which would see but a strip of the wide one
 *   (`scripts/world-pictures.mjs` takes both); the colours of the backdrop's sky are the ground until it has come.
 * @param {keyof typeof import('../pages/tab-icon.js').TAB_ICONS | string} [title.icon] The picture on the browser's tab, as `tabIcon` takes it, in the title's colours; without it the engine's own.
 * @returns {{ html: string, icon: string, styles: Array<[string, string]> }} `icon`: its address; `styles`: each style sheet with the id it goes by, in the order they stand.
 */
export function titleText({
  opening = TITLE_WORDS.opening,
  light = 'day',
  theme = {},
  look = {},
  hints,
  search = TITLE_WORDS.search,
  keys = hints ? [] : TITLE_WORDS.keys,
  backdrop = {},
  picture = null,
  icon,
  ...title
}) {
  const lit = titleLight(light),
    sky = backdrop?.layers?.find?.(layer => layer.kind === 'sky')?.stops,
    ground = sky && { '--tt-ground': `linear-gradient(${sky.map(([at, colour]) => `${colour} ${at * 100}%`).join(', ')})` };
  return {
    icon: tabIcon(icon, icon && theme.accent ? { ink: theme.accent } : {}),
    html: titleHtml({ ...title, search, hints, keys, bar: opening, picture, canvas: !!backdrop && !picture }),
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
  const { html, icon, styles } = titleText(title);
  addTabIcon(doc, icon);
  for (const [id, css] of styles.reverse()) addPageStyle(doc, id, css); // each goes before the last
  doc.body.insertAdjacentHTML('beforeend', html);
  return doc.querySelector('.tt-page');
}
