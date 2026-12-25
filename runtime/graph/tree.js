/**
 * A family tree in an element, or an organisation, or whatever has one thing under another: couples stand side by side with their children
 * under them, it grows down where there is room and to the side where there is not, and a mouse over somebody lights the lines to their
 * nearest. Somebody with two families, or a tree whose branches meet again, is drawn once.
 *
 * ```js
 * import { createTree } from 'roamwright/runtime/graph/tree.js';
 *
 * createTree({
 *   root: document.body,
 *   nodes: [
 *     { id: 'maud', name: 'Maud Venn', at: 0, until: 61 },
 *     { id: 'tam', name: 'Tam Venn', at: 14 },
 *     { id: 'isa', name: 'Isa Reed', at: 15 },
 *     { id: 'wren', name: 'Wren Venn', at: 38 },
 *   ],
 *   links: [
 *     { from: 'maud', says: 'is the mother of', to: 'tam' },
 *     { from: 'tam', says: 'is married to', to: 'isa', isBeside: true },
 *     { from: 'tam', says: 'is the father of', to: 'wren' },
 *     { from: 'isa', says: 'is the mother of', to: 'wren' },
 *   ],
 * });
 * ```
 *
 * In a wiki it is `...treeFigure({ links })`: the articles are the nodes.
 *
 * @module
 * @level page
 * @need a family tree, or an organisation, in an article or on a page
 */

import { createPageDrawing } from '../pages/page-drawing.js';
import { moreHtml } from '../pages/page-drawing-markup.js';
import { figureOf } from '../wiki/wiki-figure.js';
import { FIGURE_STYLE } from './figure-style.js';
import { GRAPH_WORDS } from './graph-words.js';
import { tieListHtml } from './ties-markup.js';
import { treeHtml } from './tree-markup.js';

const listOf = options => ({ name: options.words?.treeList ?? GRAPH_WORDS.treeList, html: tieListHtml(options) });

/**
 * Draws a tree in an element.
 *
 * @param {Parameters<typeof treeHtml>[0] & {
 *   root: HTMLElement,
 *   hasList?: boolean,
 *   theme?: Partial<typeof import('../pages/page-theme.js').PAGE_THEME>,
 *   host?: object,
 * }} options What `treeHtml` takes, and: `root`, the element; `hasList`, whether the links are listed in words under it, each with its source
 *   (true); `theme`, its colours and typefaces; `host`, the window.
 * @returns {import('../pages/page-drawing.js').PageDrawing}
 */
export function createTree({ root, hasList = true, theme, host, ...options }) {
  const made = createPageDrawing({
    ...{ root, theme, host, style: FIGURE_STYLE },
    draw: width => treeHtml({ ...options, width }),
    more: hasList && options.links.length ? listOf(options) : null,
    onDraw: showMiddle,
  });
  for (const type of ['pointerover', 'focusin']) made.drawing.addEventListener(type, ({ target }) => light(made.drawing, target));
  for (const type of ['pointerleave', 'focusout']) made.drawing.addEventListener(type, () => light(made.drawing, null));
  return made;
}

// Where it is wider than the page, whom it is about comes first, else the first at the top
function showMiddle(drawing) {
  const scroll = drawing.querySelector('.rw-scroll'),
    one = drawing.querySelector('.is-chosen') ?? drawing.querySelector('.rwf-one');
  if (scroll && one) scroll.scrollLeft = one.offsetLeft + one.offsetWidth / 2 - scroll.clientWidth / 2;
}

function light(drawing, target) {
  const one = target?.closest?.('.rwf-one')?.dataset.one;
  for (const path of drawing.querySelectorAll('path')) path.classList.toggle('is-lit', path.dataset.ends.split(' ').includes(one));
}

/** A tree as a part of a wiki: `treeFigure({ links })` in a list of a tab or a row under an article, the links between ids or names. */
export const treeFigure = figureOf({
  create: createTree,
  html: options => treeHtml(options) + (options.links.length ? moreHtml(listOf(options)) : ''),
  style: FIGURE_STYLE,
});
