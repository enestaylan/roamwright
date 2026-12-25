/**
 * A timeline and a journey as text: what happened in order, each with its date in the world's own reckoning. For a page of one's own or one
 * made at a build; `timeline.js` draws it to scale and lets a visitor come closer.
 *
 * ```js
 * import { journeyHtml, timelineListHtml } from 'roamwright/runtime/graph/timeline-markup.js';
 *
 * document.body.innerHTML =
 *   timelineListHtml({ nodes: [{ id: 'flood', name: 'The great flood', at: 24 }, { id: 'wall', name: 'The wall', at: 21, until: 26 }] }) +
 *   journeyHtml({
 *     nodes: [{ id: 'quay', name: 'The quay' }, { id: 'inn', name: 'The inn' }],
 *     links: [{ from: 'quay', says: 'uphill, in the rain', to: 'inn' }],
 *   });
 * ```
 *
 * @module
 * @level page
 * @need what happened in order, or the stops of a journey, as text a build can write
 */

import { escapeHtml } from '../pages/html-text.js';
import { legendHtml, reachPath } from '../pages/page-drawing-markup.js';
import { colorAt } from '../pages/page-theme.js';
import { figureOf } from '../wiki/wiki-figure.js';
import { createCalendar } from './calendar.js';
import { FIGURE_STYLE } from './figure-style.js';
import { GRAPH_WORDS } from './graph-words.js';
import { datedNodes } from './timeline-layout.js';

const ROW = 30; // from one row to the next
const HEAD = 30; // the dates over them
const SHORTEST = 90; // between two marked dates, in pixels
const LETTER = 6; // how wide a letter of a date is, about

/**
 * The kinds that something here is of, each with its colour, for a legend.
 *
 * @param {import('./graph-data.js').GraphKind[]} kinds All of them.
 * @param {import('./graph-data.js').GraphNode[]} nodes What there is.
 * @returns {{ id: string, name: string, color: string }[]}
 */
export function kindsIn(kinds, nodes) {
  const used = new Set(nodes.map(({ kind }) => kind));
  return kinds
    .map(({ id, name, plural, color }, i) => ({ id, name: plural ?? name ?? id, color: color ?? colorAt(i) }))
    .filter(({ id }) => used.has(id));
}

/**
 * A timeline as a list, from the first to the last: what a narrow page shows, and what a screen reader reads.
 *
 * @param {{
 *   nodes: import('./graph-data.js').GraphNode[],
 *   kinds?: import('./graph-data.js').GraphKind[],
 *   calendar?: import('./calendar.js').Calendar,
 *   reach?: (node: object) => string,
 *   hasText?: boolean,
 *   words?: Partial<typeof GRAPH_WORDS>,
 * }} options What is on it: nodes with `at`, and `until` where they lasted. `kinds` colour them; `calendar` writes the dates; `hasText`:
 *   whether each node's `text` stands under its name (true).
 * @returns {string} A numbered list without its numbers.
 */
export function timelineListHtml({ nodes, kinds = [], calendar = createCalendar(), reach = reachPath, hasText = true, words = {} }) {
  const dated = datedNodes(nodes, calendar),
    colors = new Map(kindsIn(kinds, nodes).map(({ id, color }) => [id, color]));
  if (!dated.length) return `<p>${escapeHtml(words.undated ?? GRAPH_WORDS.undated)}</p>`;
  let last = '';
  const rows = dated.map(({ node }) => {
    const date = calendar.span(node),
      isSame = date === last,
      name = escapeHtml(node.name ?? node.id),
      to = reach(node);
    last = date;
    return (
      `<li${isSame ? ' class="is-same"' : ''}${colors.has(node.kind) ? ` style="--c:${escapeHtml(colors.get(node.kind))}"` : ''}>${isSame ? '' : `<small>${escapeHtml(date)}</small>`}` +
      `${to ? `<a ${to}>${name}</a>` : `<b>${name}</b>`}${hasText && node.text ? `<p>${escapeHtml(node.text)}</p>` : ''}</li>`
    );
  });
  return `<ol class="rwf-rail">${rows.join('')}</ol>`;
}

/**
 * What is seen of a timeline to scale: the marked dates, and the items that a view shows.
 *
 * @param {{
 *   items: import('./timeline-layout.js').TimelineItem[],
 *   rows: number,
 *   view: { left: number, width: number, scale: number },
 *   kinds?: import('./graph-data.js').GraphKind[],
 *   calendar?: import('./calendar.js').Calendar,
 *   reach?: (node: object) => string,
 *   words?: Partial<typeof GRAPH_WORDS>,
 * }} options What `layOutTimeline` gave (`items`, `rows`), and `view`: the pixel at its left side, its width, and its `scale`.
 * @returns {string} What stands in an element of class `rwf-time`.
 */
export function timelineViewHtml({ items, rows, view, kinds = [], calendar = createCalendar(), reach = reachPath, words = {} }) {
  const { left, width, scale } = view,
    colors = new Map(
      kindsIn(
        kinds,
        items.map(({ node }) => node),
      ).map(({ id, color }) => [id, color]),
    ),
    colorOf = node => (colors.has(node.kind) ? `;--c:${escapeHtml(colors.get(node.kind))}` : ''),
    dates = calendar
      .ticks(left / scale, (left + width) / scale, Math.max(2, Math.floor(width / SHORTEST)))
      .map(({ at, name }) => ({ x: at * scale - left, name }))
      .filter(({ x }) => x >= 0 && x <= width - 24)
      .map(roomForNames())
      .map(({ x, name }) => `<i class="rwf-date" style="left:${tenth(x)}px">${escapeHtml(name)}</i>`);
  let hidden = 0;
  const drawn = items.map(({ node, x, width: long, row, isInside }) => {
    const from = x - left;
    if (from > width || from + long + (isInside ? 0 : 260) < 0) return '';
    if (row < 0) {
      if (from + long < 0) return '';
      hidden++;
      return `<i class="rwf-mark" style="left:${tenth(from)}px;top:${HEAD + rows * ROW + 6}px${colorOf(node)}"></i>`;
    }
    const to = reach(node),
      tag = to ? 'a' : 'span',
      name = node.name ?? node.id,
      // the name of what began before the view stays in it
      pushed = isInside ? Math.min(Math.max(0, -from), Math.max(0, long - name.length * 7 - 14)) : 0,
      date = calendar.span(node);
    return (
      `<${tag} class="rwf-when${isInside ? ' is-inside' : ''}" draggable="false" title="${escapeHtml(`${name} · ${date}`)}" ` +
      `style="left:${tenth(from)}px;top:${HEAD + row * ROW}px${colorOf(node)}" ${to}><i style="width:${tenth(long)}px"></i>` +
      `<b${pushed ? ` style="left:${tenth(pushed + 7)}px"` : ''}>${escapeHtml(name)}</b></${tag}>`
    );
  });
  const more = hidden
    ? `<small class="rwf-hidden" style="top:${HEAD + rows * ROW + 20}px">${escapeHtml((words.more ?? GRAPH_WORDS.more)(hidden))}</small>`
    : '';
  return dates.join('') + drawn.join('') + more;
}

// Dates whose words would run into those before keep their line and lose their words
function roomForNames() {
  let free = -Infinity;
  return ({ x, name }) => {
    if (x < free) return { x, name: '' };
    free = x + name.length * LETTER + 12;
    return { x, name };
  };
}

/**
 * How tall a timeline to scale is.
 *
 * @param {number} rows Its rows.
 * @param {boolean} hasMarks Whether something found no room in them.
 * @returns {number} In pixels.
 */
export const timelineHeight = (rows, hasMarks) => HEAD + rows * ROW + (hasMarks ? 44 : 8);

const tenth = value => Math.round(value * 10) / 10;

/**
 * The stops of a journey one after the other, with what lies between each two.
 *
 * @param {{
 *   nodes: import('./graph-data.js').GraphNode[],
 *   links: import('./graph-data.js').GraphLink[],
 *   calendar?: import('./calendar.js').Calendar,
 *   reach?: (node: object) => string,
 * }} options The places, and the ways between them in the order they were gone: each `from` one `to` the next, `says` how. A way that starts
 *   somewhere else than the last one ended begins a new line.
 * @returns {string} Numbered lists.
 */
export function journeyHtml({ nodes, links, calendar = createCalendar(), reach = reachPath }) {
  const byId = new Map(nodes.map(node => [node.id, node])),
    ways = [];
  for (const link of links) {
    if (ways.at(-1)?.at(-1).to !== link.from) ways.push([]);
    ways.at(-1).push(link);
  }
  const stop = (id, way) => {
    const node = byId.get(id) ?? { id },
      to = reach(node),
      name = escapeHtml(node.name ?? id),
      date = calendar.span(way ?? {});
    return (
      `<li>${way?.says || date ? `<small>${[date, way?.says].filter(Boolean).map(escapeHtml).join(' · ')}</small>` : ''}` +
      `${to ? `<a ${to}>${name}</a>` : `<b>${name}</b>`}</li>`
    );
  };
  return ways.map(way => `<ol class="rwf-journey">${stop(way[0].from)}${way.map(link => stop(link.to, link)).join('')}</ol>`).join('');
}

/** A journey as a part of a wiki: `journeyFigure({ links })` in a list of a tab or a row under an article, the links between ids or names. */
export const journeyFigure = figureOf({ html: journeyHtml, style: FIGURE_STYLE });

/**
 * The timeline's list with its legend, as a page a build writes shows it.
 *
 * @param {Parameters<typeof timelineListHtml>[0]} options What the list takes.
 * @returns {string}
 */
export const timelineHtml = options =>
  legendHtml(
    kindsIn(
      options.kinds ?? [],
      datedNodes(options.nodes, options.calendar).map(({ node }) => node),
    ),
  ) + timelineListHtml(options);
