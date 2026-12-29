/**
 * What drawings in a page have in common, as text: a legend, and the same in words folded under them. Shared by family trees, timelines and
 * charts; for a page a build writes, or a drawing of one's own.
 * @module
 *
 * ```js
 * const html = legendHtml([{ name: 'Nobles', color: '#a04030' }, { name: 'Traders', color: '#3060a0' }]);
 * ```
 *
 * @level page
 * @need a legend for a chart or a family tree in a page
 */

import { escapeHtml } from './html-text.js';
import { themed } from './page-theme.js';

/** The stylesheet of these parts; `createPageDrawing` puts it in the document. */
export const DRAWING_STYLE = Object.freeze({
  id: 'rw-drawing-style',
  css: `
.rw-drawing, .rw-static { color: ${themed('text')}; font: 14px/1.45 ${themed('font')}; }
.rw-scroll { overflow: auto; max-width: 100%; overscroll-behavior-x: contain; }
.rw-scroll:focus-visible { outline: 1px solid ${themed('accent')}; outline-offset: 2px; }
.rw-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 0 0 10px; padding: 0; list-style: none; font-size: 13px; }
.rw-legend li { display: flex; align-items: center; gap: 7px; margin: 0; color: ${themed('soft')}; }
.rw-legend i { flex: none; width: 11px; height: 11px; border-radius: 3px; background: var(--c); }
.rw-legend.is-line i { height: 2px; width: 16px; border-radius: 1px; }
.rw-legend button { display: flex; align-items: center; gap: 7px; min-height: 28px; padding: 2px 9px; border: 1px solid ${themed('line')}; border-radius: 999px;
  color: inherit; background: none; font: inherit; cursor: pointer; }
.rw-legend button:hover { border-color: ${themed('accent')}; }
.rw-legend button[aria-pressed="false"] { color: ${themed('dim')}; }
.rw-legend button[aria-pressed="false"] i { background: none; box-shadow: inset 0 0 0 1.5px var(--c); }
.rw-more { margin-top: 10px; }
.rw-more > summary { padding: 7px 10px; border: 1px solid ${themed('line')}; border-radius: 8px; cursor: pointer; color: ${themed('accent')}; }
.rw-more h4 { margin: 14px 0 2px; font: 600 14px ${themed('font')}; }
.rw-more ul { margin: 4px 0 10px; padding-left: 20px; }
.rw-more ul li { padding: 3px 0; }
.rw-more li a { color: inherit; font-weight: 600; text-underline-offset: 3px; }
.rw-more li small { color: ${themed('dim')}; }
`,
});

/**
 * What stands under a drawing, folded: the same in words, which a screen reader reads and which has what the drawing has no room for.
 *
 * @param {{ name: string, html: string }} more Its button's words, and what opens.
 * @returns {string}
 */
export const moreHtml = ({ name, html }) => `<details class="rw-more"><summary>${escapeHtml(name)}</summary>${html}</details>`;

/**
 * What each colour stands for.
 *
 * @param {{ id?: string, name: string, color: string }[]} items What there is, in the order of its colours.
 * @param {object} [options]
 * @param {boolean} [options.isLine=false] Whether the drawing's marks are lines.
 * @param {Set<string> | null} [options.hidden=null] The ids that are left out just now: with it each is a button (`data-kind`) that says so.
 * @param {string} [options.name=''] What the buttons are for, to a screen reader.
 * @returns {string} '' for less than two: the drawing's own name says what one is.
 */
export function legendHtml(items, { isLine = false, hidden = null, name = '' } = {}) {
  if (items.length < 2) return '';
  const rows = items.map(({ id, name: called, color }) => {
    const words = `<i style="--c:${escapeHtml(color)}"></i>${escapeHtml(called)}`;
    return `<li>${hidden ? `<button type="button" data-kind="${escapeHtml(id)}" aria-pressed="${!hidden.has(id)}">${words}</button>` : words}</li>`;
  });
  return `<ul class="rw-legend${isLine ? ' is-line' : ''}"${name ? ` aria-label="${escapeHtml(name)}"` : ''}>${rows.join('')}</ul>`;
}

/**
 * The link to a node's own page, as attributes: what a drawing takes for `reach` when it is told nothing else.
 *
 * @param {{ path?: string }} node What has the page.
 * @returns {string} '' where it has none.
 */
export const reachPath = ({ path }) => (path ? `href="${escapeHtml(path)}" data-open="${escapeHtml(path)}"` : '');
