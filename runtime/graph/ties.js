/**
 * Who knows whom, in an element: people in their groups with a line and a few words for each tie, laid out for the width there is, and all
 * the ties in a list under it. For some dozens of people; a world's whole graph is `graph-page.js`.
 *
 * ```js
 * import { createTies } from 'roamwright/runtime/graph/ties.js';
 *
 * createTies({
 *   root: document.body,
 *   kinds: [{ id: 'crew', name: 'The crew' }, { id: 'port', name: 'The port' }],
 *   nodes: [
 *     { id: 'orla', kind: 'crew', name: 'Orla Venn', path: 'wiki/person/orla-venn' },
 *     { id: 'tam', kind: 'crew', name: 'Tam Venn' },
 *     { id: 'isa', kind: 'port', name: 'Isa Reed' },
 *   ],
 *   links: [{ from: 'orla', says: 'taught', to: 'tam' }, { from: 'tam', says: 'married', to: 'isa' }],
 * });
 * ```
 *
 * In a wiki it is `...tiesFigure({ links })`: the articles are the people, their kinds the groups.
 *
 * @module
 * @level page
 * @need who knows whom, in an article or on a page
 */

import { createPageDrawing } from '../pages/page-drawing.js';
import { moreHtml } from '../pages/page-drawing-markup.js';
import { figureOf } from '../wiki/wiki-figure.js';
import { FIGURE_STYLE } from './figure-style.js';
import { GRAPH_WORDS } from './graph-words.js';
import { tieListHtml, tiesHtml } from './ties-markup.js';

const listOf = options => ({ name: options.words?.tieList ?? GRAPH_WORDS.tieList, html: tieListHtml(options) });

/**
 * Draws ties in an element.
 *
 * @param {Parameters<typeof tiesHtml>[0] & {
 *   root: HTMLElement,
 *   hasList?: boolean,
 *   theme?: Partial<typeof import('../pages/page-theme.js').PAGE_THEME>,
 *   host?: object,
 * }} options What `tiesHtml` takes, and: `root`, the element; `hasList`, whether all the ties are listed under the drawing (true); `theme`,
 *   its colours and typefaces; `host`, the window.
 * @returns {import('../pages/page-drawing.js').PageDrawing}
 */
export function createTies({ root, hasList = true, theme, host, ...options }) {
  return createPageDrawing({
    ...{ root, theme, host, style: FIGURE_STYLE },
    draw: width => tiesHtml({ ...options, width }),
    more: hasList ? listOf(options) : null,
  });
}

/** Who knows whom as a part of a wiki: `tiesFigure({ links })` in a list of a tab or a row under an article, the links between ids or names. */
export const tiesFigure = figureOf({
  create: createTies,
  html: options => tiesHtml(options) + moreHtml(listOf(options)),
  style: FIGURE_STYLE,
});
