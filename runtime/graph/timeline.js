/**
 * A timeline in an element: what happened, and what lasted, along the world's own years. It is drawn to scale, and one drags it, comes
 * closer with the buttons, a pinch or Ctrl and the wheel, and leaves out a kind by its colour. On a narrow page it is a list from the first
 * to the last.
 *
 * ```js
 * import { createCalendar } from 'roamwright/runtime/graph/calendar.js';
 * import { createTimeline } from 'roamwright/runtime/graph/timeline.js';
 *
 * createTimeline({
 *   root: document.body,
 *   calendar: createCalendar({ units: [{ id: 'year' }], write: ([year]) => `Year ${year}` }),
 *   nodes: [
 *     { id: 'wall', name: 'The wall is built', at: 21, until: 26 },
 *     { id: 'flood', name: 'The great flood', at: 24, text: 'The lower town stood in water for a month.' },
 *   ],
 * });
 * ```
 *
 * In a wiki it is `...timelineFigure()`: the articles that have an `at` are on it.
 *
 * @module
 * @level page
 * @need a timeline of a world's events, in an article or on a page
 */

import { escapeHtml } from '../pages/html-text.js';
import { createPageDrawing } from '../pages/page-drawing.js';
import { legendHtml } from '../pages/page-drawing-markup.js';
import { figureOf } from '../wiki/wiki-figure.js';
import { FIGURE_STYLE } from './figure-style.js';
import { zoomGraphAt } from './graph-camera.js';
import { createGraphPointer } from './graph-pointer.js';
import { GRAPH_WORDS } from './graph-words.js';
import { datedNodes, layOutTimeline } from './timeline-layout.js';
import { kindsIn, timelineHeight, timelineHtml, timelineListHtml, timelineViewHtml } from './timeline-markup.js';

const NARROW = 560; // below it, a list
const CLOSER = 1.8; // what a button zooms by
const EDGE = 14; // pixels kept free at the left,
const NAMES = 180; // and at the right, for the last name
const KEYS = { ArrowLeft: -0.2, ArrowRight: 0.2 }; // how much of the view an arrow moves by

/**
 * Draws a timeline in an element.
 *
 * @param {Omit<Parameters<typeof timelineListHtml>[0], 'hasText'> & {
 *   root: HTMLElement,
 *   most?: number,
 *   hasList?: boolean,
 *   theme?: Partial<typeof import('../pages/page-theme.js').PAGE_THEME>,
 *   host?: object,
 * }} options What `timelineListHtml` takes, and: `root`, the element; `most`, how many rows it may have (12); `hasList`, whether it stands
 *   under it as a list too (true); `theme`, its colours and typefaces; `host`, the window.
 * @returns {import('../pages/page-drawing.js').PageDrawing}
 */
export function createTimeline({ root, most = 12, hasList = true, theme, host = globalThis, ...options }) {
  const { nodes, kinds = [], calendar } = options,
    say = { ...GRAPH_WORDS, ...options.words },
    dated = datedNodes(nodes, calendar),
    first = dated[0]?.start ?? 0,
    last = Math.max(first, ...dated.map(({ end }) => end)),
    legend = kindsIn(
      kinds,
      dated.map(({ node }) => node),
    ),
    hidden = new Set(), // kinds that are left out just now
    camera = { x: 0, y: 0, scale: 0, fitScale: 0 },
    size = { width: 0, height: 0 };
  let stage = null, // the element that holds the drawing
    laid = null, // for which scale and kinds, and what
    isWaiting = false,
    isWhole = true; // all of it is in view, and stays so when the width changes

  const shown = () => nodes.filter(({ kind }) => !hidden.has(kind));
  const isList = width => width < NARROW || dated.length < 2 || last === first;

  const fit = () => {
    camera.fitScale = camera.scale = Math.max(1, size.width - EDGE - Math.min(NAMES, size.width / 4)) / (last - first);
    camera.x = first + (size.width / 2 - EDGE) / camera.scale;
    isWhole = true;
  };
  const drawView = () => {
    isWaiting = false;
    const time = stage.querySelector('.rwf-time');
    if (!time) return;
    const { scale } = camera,
      half = size.width / 2 / scale;
    // something of it is always in view
    camera.x = Math.min(Math.max(camera.x, first + Math.min(half - EDGE / scale, (last - first) / 2)), last + half * 0.5);
    if (laid?.scale !== scale) laid = { scale, ...layOutTimeline({ nodes: shown(), scale, calendar, most }) };
    const height = timelineHeight(
      laid.rows,
      laid.items.some(({ row }) => row < 0),
    );
    // never lower again while one moves about in it, so that the page under it stands still
    size.height = Math.max(size.height, height);
    time.style.height = `${size.height}px`;
    time.innerHTML = timelineViewHtml({
      ...{ ...options, items: laid.items, rows: laid.rows },
      view: { left: camera.x * scale - size.width / 2, width: size.width, scale },
    });
  };
  const moved = () => {
    isWhole = false;
    if (isWaiting) return;
    isWaiting = true;
    host.requestAnimationFrame(drawView);
  };
  const zoom = factor => {
    zoomGraphAt(camera, factor, { px: size.width / 2, py: 0, ...size, least: 1, most: 400 });
    moved();
  };

  function listen(drawing, width) {
    const widthBefore = size.width || width;
    stage = drawing;
    size.width = width;
    size.height = 0;
    drawing.querySelector('.rw-legend')?.addEventListener('click', event => {
      const kind = event.target.closest('[data-kind]')?.dataset.kind;
      if (kind === undefined) return;
      if (!hidden.delete(kind)) hidden.add(kind);
      laid = null;
      made.draw();
      drawing.querySelector(`[data-kind="${kind}"]`)?.focus();
    });
    const time = drawing.querySelector('.rwf-time');
    if (!time) return;
    createGraphPointer({ element: time, camera, size, free: false, onMove: moved, least: 1, most: 400 });
    time.addEventListener('keydown', event => {
      if (event.target !== time || !(event.key in KEYS)) return;
      event.preventDefault();
      event.stopPropagation(); // it moves the timeline, not the visitor
      camera.x += (KEYS[event.key] * size.width) / camera.scale;
      moved();
    });
    drawing.querySelector('.rwf-zoom').addEventListener('click', event => {
      const by = event.target.closest('[data-by]')?.dataset.by;
      if (by === 'fit') {
        fit();
        host.requestAnimationFrame(drawView);
      } else if (by) zoom(by === 'in' ? CLOSER : 1 / CLOSER);
    });
    if (isWhole) fit();
    else camera.fitScale *= width / widthBefore;
    laid = null;
    drawView();
  }

  const button = (by, sign, name) =>
    `<button type="button" data-by="${by}" aria-label="${escapeHtml(name)}" title="${escapeHtml(name)}">${sign}</button>`;
  const made = createPageDrawing({
    ...{ root, theme, host, style: FIGURE_STYLE },
    draw: width =>
      legendHtml(legend, { hidden, name: say.kinds }) +
      (isList(width)
        ? timelineListHtml({ ...options, nodes: shown() })
        : `<div class="rwf-time" tabindex="0" role="group" aria-label="${escapeHtml(say.timeline)}"></div>` +
          `<div class="rwf-zoom">${button('in', '+', say.zoomIn)}${button('out', '−', say.zoomOut)}${button('fit', '⤢', say.fit)}</div>`),
    more: hasList && dated.length > 1 ? { name: say.timelineList, html: timelineListHtml(options) } : null,
    onDraw: listen,
  });
  return made;
}

/** A timeline as a part of a wiki: `timelineFigure({ calendar })` in a list of a tab or a row under an article, of the articles that have an `at`. */
export const timelineFigure = figureOf({ create: createTimeline, html: timelineHtml, style: FIGURE_STYLE });
