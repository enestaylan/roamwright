/**
 * A simple chart in an element: bars, shares of a whole, or lines over the world's own years. It is laid out for the width there is, has its
 * numbers as a table under it, and on lines the values of a date are read by pointing at it.
 *
 * ```js
 * import { createChart } from 'roamwright/runtime/graph/chart.js';
 *
 * createChart({
 *   root: document.body,
 *   as: 'lines', // or 'bars', 'shares'
 *   kinds: [{ id: 'herring', name: 'Herring' }, { id: 'cod', name: 'Cod' }],
 *   nodes: [
 *     { id: 'h1', kind: 'herring', at: 20, value: 310 },
 *     { id: 'h2', kind: 'herring', at: 24, value: 120 },
 *     { id: 'c1', kind: 'cod', at: 20, value: 90 },
 *     { id: 'c2', kind: 'cod', at: 24, value: 140 },
 *   ],
 *   say: value => `${value} crates`,
 * });
 * ```
 *
 * In a wiki it is `...chartFigure({ as: 'bars' })`: the articles that have a `value` are in it.
 *
 * @module
 * @level page
 * @need a chart of a world's numbers, in an article or on a page
 */

import { escapeHtml } from '../pages/html-text.js';
import { createPageDrawing } from '../pages/page-drawing.js';
import { moreHtml } from '../pages/page-drawing-markup.js';
import { figureOf } from '../wiki/wiki-figure.js';
import { createCalendar } from './calendar.js';
import { chartHtml, chartTableHtml, layOutLines } from './chart-markup.js';
import { FIGURE_STYLE } from './figure-style.js';
import { GRAPH_WORDS } from './graph-words.js';

const tableOf = options => ({ name: options.words?.chartTable ?? GRAPH_WORDS.chartTable, html: chartTableHtml(options) });

/**
 * Draws a chart in an element.
 *
 * @param {import('./chart-markup.js').ChartOptions & {
 *   root: HTMLElement,
 *   hasTable?: boolean,
 *   theme?: Partial<typeof import('../pages/page-theme.js').PAGE_THEME>,
 *   host?: object,
 * }} options What `chartHtml` takes, and: `root`, the element; `hasTable`, whether its numbers stand under it as a table too (true); `theme`, its
 *   colours and typefaces; `host`, the window.
 * @returns {import('../pages/page-drawing.js').PageDrawing}
 */
export function createChart({ root, hasTable = true, theme, host, ...options }) {
  return createPageDrawing({
    ...{ root, theme, host, style: FIGURE_STYLE },
    draw: width => chartHtml({ ...options, width }),
    more: hasTable ? tableOf(options) : null,
    onDraw: (drawing, width) => {
      if (options.as === 'lines') readByPointing(drawing.querySelector('.rwf-lines'), { ...options, width });
    },
  });
}

// A line at the date nearest to the pointer, with every value it has
function readByPointing(element, options) {
  const { lines, foot, width } = layOutLines(options),
    { calendar = createCalendar(), say = String } = options,
    points = lines.flatMap(line => line.points.map(point => ({ ...point, line })));
  if (!points.length) return;
  const mark = element.ownerDocument.createElement('div');
  mark.className = 'rwf-at';
  mark.hidden = true;
  mark.style.height = `${foot}px`;
  element.append(mark);
  const show = event => {
    const box = element.getBoundingClientRect(),
      px = ((event.clientX - box.left) / (box.width || width)) * width,
      nearest = points.reduce((best, point) => (Math.abs(point.x - px) < Math.abs(best.x - px) ? point : best)),
      there = points.filter(({ x }) => Math.abs(x - nearest.x) < 0.5);
    mark.hidden = false;
    mark.style.left = `${nearest.x}px`;
    mark.classList.toggle('is-left', nearest.x > width / 2);
    mark.innerHTML =
      `<span><small>${escapeHtml(calendar.say(nearest.node.at))}</small>` +
      there
        .map(
          ({ line, node }) =>
            `<div><i${line.color ? ` style="--c:${escapeHtml(line.color)}"` : ''}></i>${escapeHtml([say(node.value), line.name].filter(Boolean).join(' · '))}</div>`,
        )
        .join('') +
      '</span>';
  };
  element.addEventListener('pointermove', show);
  element.addEventListener('pointerdown', show);
  element.addEventListener('pointerleave', () => (mark.hidden = true));
}

/** A chart as a part of a wiki: `chartFigure({ as: 'shares' })` in a list of a tab or a row under an article, of the articles with a `value`. */
export const chartFigure = figureOf({
  create: createChart,
  html: options => chartHtml(options) + moreHtml(tableOf(options)),
  style: FIGURE_STYLE,
});
