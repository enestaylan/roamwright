/**
 * An element that holds a drawing made for its width, and makes it again when that changes: what a family tree, a timeline, a chart and a
 * drawing of one's own share. The drawing is text (`draw(width)`), so the same one can be written by a build.
 *
 * ```js
 * import { createPageDrawing } from 'roamwright/runtime/pages/page-drawing.js';
 *
 * createPageDrawing({
 *   root: document.body,
 *   draw: width => `<svg viewBox="0 0 ${width} 40"><path d="M0 20H${width}" stroke="currentColor"/></svg>`,
 *   more: { name: 'In words', html: '<p>A line from side to side.</p>' },
 * });
 * ```
 *
 * @module
 * @level page
 * @need a drawing of my own in an article, as wide as there is room
 */

import { DRAWING_STYLE, moreHtml } from './page-drawing-markup.js';
import { addPageStyle, applyPageTheme } from './page-theme.js';

const UNSEEN = 720; // the width to draw for while the element is not laid out

/**
 * Puts a drawing in an element.
 *
 * @param {object} options
 * @param {HTMLElement} options.root The element it is put into, after what is there.
 * @param {(width: number) => string} options.draw The drawing for a width in pixels, as HTML or SVG.
 * @param {{ name: string, html: string } | null} [options.more=null] What stands under it, folded.
 * @param {string} [options.name=''] The class of its element.
 * @param {{ id: string, css: string }} [options.style] Its stylesheet, put in the document once.
 * @param {Partial<typeof import('./page-theme.js').PAGE_THEME>} [options.theme] Its colours and typefaces.
 * @param {(drawing: HTMLElement, width: number) => void} [options.onDraw] Told when it is drawn: to listen to what is in it.
 * @param {object} [options.host=globalThis] The window.
 * @returns {PageDrawing}
 */
export function createPageDrawing({ root, draw, more = null, name = '', style, theme = {}, onDraw = () => {}, host = globalThis }) {
  const { document } = host,
    element = document.createElement('div'),
    drawing = document.createElement('div');
  let width = 0;
  for (const { id, css } of [style, DRAWING_STYLE].filter(Boolean)) addPageStyle(document, id, css);
  element.className = `rw-drawing ${name}`.trim();
  applyPageTheme(element, theme);
  element.append(drawing);
  if (more) element.insertAdjacentHTML('beforeend', moreHtml(more));
  root.append(element);

  const drawNow = () => {
    width = element.clientWidth || UNSEEN;
    drawing.innerHTML = draw(width);
    onDraw(drawing, width);
  };
  const watcher =
    host.ResizeObserver &&
    new host.ResizeObserver(() => {
      if (element.clientWidth && element.clientWidth !== width) drawNow();
    });
  drawNow();
  watcher?.observe(element);
  return {
    element,
    drawing,
    draw: drawNow,
    destroy() {
      watcher?.disconnect();
      element.remove();
    },
  };
}

/**
 * @typedef {object} PageDrawing
 * @property {HTMLElement} element All of it.
 * @property {HTMLElement} drawing What holds the drawing alone.
 * @property {() => void} draw Draws it again, as when its pictures have come.
 * @property {() => void} destroy Takes it out of the page.
 */
