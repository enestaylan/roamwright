/**
 * The stylesheets of a graph: of the drawing alone (`graph-view.js`), and of the page round it (`graph-page.js`). They take their colours from the look every page of a world shares (`page-theme.js`), so a world recolours them with `theme`, or by setting `--rw-*`.
 * @module
 *
 * ```js
 * addGraphViewStyle(document);
 * ```
 *
 * @level page
 * @need the look of a graph of people and places, drawn in a page
 */

import { addPageStyle, themed } from '../pages/page-theme.js';

const LINE = `1px solid ${themed('line')}`;

/** The drawing: a canvas that fills its element, a line of words over it while it is laid out, and three buttons. */
export const GRAPH_VIEW_CSS = `
.rwg-view { position: relative; height: 100%; min-height: 200px; overflow: hidden; cursor: grab; color: ${themed('text')}; font: 13px/1.35 ${themed('font')}; }
.rwg-view canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.rwg-view canvas.is-over { cursor: pointer; }
.rwg-view canvas.is-dragged { cursor: grabbing; }
.rwg-status {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); margin: 0; color: ${themed('dim')};
  font-style: italic; pointer-events: none;
}
.rwg-zoom { position: absolute; left: 12px; bottom: 12px; display: flex; flex-direction: column; gap: 4px; }
.rwg-zoom button {
  width: 32px; height: 32px; padding: 0; border-radius: 8px; font: 600 16px/1 ${themed('font')}; cursor: pointer;
  color: ${themed('text')}; background: ${themed('paper')}; border: ${LINE};
}
.rwg-zoom button:hover { border-color: ${themed('accent')}; }
`;

/** The page round it: a bar with the search, the steps and the legend, and the card of what is chosen. */
export const GRAPH_PAGE_CSS = `
.rw-graph {
  container-type: size; /* its own size, not the window's, says whether it is short or narrow */
  position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0;
  color: ${themed('text')}; font: 13px/1.35 ${themed('font')};
}
.rwg-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 14px; border-bottom: ${LINE}; }
.rwg-find { position: relative; flex: 1 1 220px; max-width: 380px; }
.rwg-find input {
  box-sizing: border-box; width: 100%; padding: 7px 10px 7px 30px; border-radius: 9px; font: inherit; color: ${themed('text')};
  background: ${themed('field')} no-repeat 9px 50% / 14px
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239fb0ab' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='6.5'/%3E%3Cpath d='M15.5 15.5L21 21'/%3E%3C/svg%3E");
  border: ${LINE}; outline: none;
}
.rwg-find input:focus { border-color: ${themed('accent')}; }
.rwg-results {
  position: absolute; z-index: 4; top: calc(100% + 4px); left: 0; right: 0; margin: 0; padding: 4px; list-style: none;
  background: ${themed('paper')}; border: ${LINE}; border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); max-height: min(340px, 60cqh); overflow: auto;
}
.rwg-results button, .rwg-chips button {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px; border: 0; border-radius: 7px;
  background: none; color: ${themed('text')}; font: inherit; text-align: left; cursor: pointer;
}
.rwg-results button:hover, .rwg-results button.is-picked, .rwg-chips button:hover { background: ${themed('hover')}; }
.rwg-results b { font-weight: 600; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rwg-results small { color: ${themed('dim')}; white-space: nowrap; }
.rwg-none { padding: 6px 8px; color: ${themed('dim')}; }
.rwg-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5); }
.rwg-steps { display: flex; align-items: center; gap: 6px; color: ${themed('dim')}; }
.rwg-steps select { font: inherit; color: ${themed('text')}; background: ${themed('field')}; border: ${LINE}; border-radius: 8px; padding: 5px 6px; }
.rwg-legend { display: flex; flex-wrap: wrap; gap: 5px; flex: 1 1 100%; }
.rwg-legend button {
  display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px 3px 7px; border-radius: 999px; cursor: pointer;
  font: inherit; font-size: 12px; color: ${themed('text')}; background: ${themed('field')}; border: ${LINE};
}
.rwg-legend button:hover { border-color: ${themed('accent')}; }
.rwg-legend button small { color: ${themed('dim')}; }
.rwg-legend button[aria-pressed='false'] { opacity: 0.42; }
.rwg-legend button[aria-pressed='false'] .rwg-dot { background: transparent !important; box-shadow: inset 0 0 0 1.5px ${themed('dim')}; }
.rwg-stage { position: relative; flex: 1; min-height: 0; }
.rwg-stage .rwg-view { min-height: 0; }
.rwg-card {
  position: absolute; z-index: 1; top: 12px; right: 12px; bottom: 12px; box-sizing: border-box; width: min(340px, 44%); overflow: auto;
  padding: 14px 16px 16px; background: ${themed('paper')}; border: ${LINE}; border-radius: ${themed('radius')};
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4); -webkit-user-select: text; user-select: text;
}
.rwg-card[hidden] { display: none; }
.rwg-close {
  position: absolute; top: 6px; right: 6px; width: 34px; height: 34px; border: 0; background: none; cursor: pointer;
  color: ${themed('dim')}; font-size: 22px; line-height: 1;
}
.rwg-kind { display: flex; align-items: center; gap: 7px; margin-right: 28px; color: ${themed('dim')}; font-size: 11.5px; letter-spacing: 0.06em; text-transform: uppercase; }
.rwg-card h3 { margin: 6px 28px 6px 0; font: 400 22px/1.15 ${themed('display')}; }
.rwg-card p { margin: 0 0 10px; color: ${themed('dim')}; }
.rwg-pages { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; margin-bottom: 6px; }
.rwg-open { color: ${themed('accent')}; text-decoration: none; font-weight: 600; }
.rwg-open:hover { text-decoration: underline; }
.rwg-card h4 { margin: 12px 0 4px; font-size: 11.5px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: ${themed('dim')}; }
.rwg-sentences { margin: 0; padding: 0; list-style: none; }
.rwg-sentences li { padding: 2px 0; }
.rwg-sentences small { opacity: 0.7; white-space: nowrap; }
.rwg-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0 4px; }
.rwg-chips button { padding: 4px 6px; }
.rwg-chips button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@container (max-height: 520px) {
  .rwg-bar { padding: 6px 10px; gap: 6px 10px; }
  .rwg-legend { gap: 4px; }
  .rwg-legend button { padding: 1px 7px 1px 6px; font-size: 11px; gap: 5px; }
  .rwg-card { top: 8px; bottom: 8px; right: 8px; padding: 10px 12px; }
  .rwg-card h3 { font-size: 18px; }
}
@container (max-width: 560px) {
  /* upright on a phone: the search takes the whole line, and the card rises from the bottom, under the graph's middle */
  .rwg-bar { padding: 8px 10px; gap: 6px 8px; }
  .rwg-find { flex-basis: 100%; max-width: none; }
  .rwg-legend { gap: 4px; }
  .rwg-legend button { padding: 1px 7px 1px 6px; font-size: 11px; gap: 5px; }
  .rwg-card { top: auto; left: 8px; right: 8px; bottom: 8px; width: auto; max-height: 50%; padding: 10px 12px; }
  .rwg-card h3 { font-size: 18px; }
}
`;

/**
 * Puts the drawing's stylesheet in a document, once.
 *
 * @param {Document} doc
 */
export const addGraphViewStyle = doc => addPageStyle(doc, 'rw-graph-view-style', GRAPH_VIEW_CSS);

/**
 * Puts the page's stylesheet in a document, once.
 *
 * @param {Document} doc
 */
export const addGraphPageStyle = doc => addPageStyle(doc, 'rw-graph-style', GRAPH_PAGE_CSS);
