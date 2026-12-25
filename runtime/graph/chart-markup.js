/**
 * Simple charts as text, of the same nodes a graph has: how much each is (bars), what each is of the whole (shares), how something went over
 * time (lines). For a page of one's own or one made at a build; `chart.js` puts one in an element.
 *
 * ```js
 * import { chartHtml } from 'roamwright/runtime/graph/chart-markup.js';
 *
 * document.body.innerHTML = chartHtml({
 *   nodes: [{ id: 'flour', name: 'Flour', value: 40 }, { id: 'salt', name: 'Salt', value: 12 }],
 *   say: value => `${value} sacks`,
 * });
 * ```
 *
 * @module
 * @level page
 * @need numbers of a world side by side, as text a build can write
 */

import { escapeHtml } from '../pages/html-text.js';
import { legendHtml, reachPath } from '../pages/page-drawing-markup.js';
import { colorAt, KIND_COLORS, OTHER_COLOR } from '../pages/page-theme.js';
import { createCalendar, roundUp } from './calendar.js';
import { GRAPH_WORDS } from './graph-words.js';
import { kindsIn } from './timeline-markup.js';

const LETTER = 6.6; // how wide a letter of a name is, about
const TALL = 220; // of a chart of lines, in pixels, with its dates
const FOOT = 24; // the dates under it
const HEAD = 12; // over the highest value
const DATE_WIDTH = 90; // between two marked dates
const NAME_HEIGHT = 15; // two names at the lines' ends stand so far apart, or go

/**
 * @typedef {object} ChartOptions What there is and how it is shown.
 * @property {'bars' | 'shares' | 'lines'} [as='bars'] How much each is, what each is of the whole, or how it went over time.
 * @property {import('./graph-data.js').GraphNode[]} nodes What is measured: nodes with a `value`, and for lines an `at` too. Others are left
 *   out, and so is a share that is not above 0.
 * @property {import('./graph-data.js').GraphKind[]} [kinds] Their colours. Lines have one for each kind.
 * @property {(value: number) => string} [say] Writes a value, with its unit.
 * @property {import('./calendar.js').Calendar} [calendar] Writes the dates.
 * @property {number} [most] At most so many bars or shares: the smallest are put together as one (all bars, and as many shares as there are
 *   colours that can be told apart).
 * @property {boolean} [isSorted=false] Whether the largest comes first, in place of the order they are given in.
 * @property {(node: object) => string} [reach] The attributes of the link to its page (`href` to its `path` when left out; '' for none).
 * @property {number} [width=1000] How wide it is shown, in pixels.
 * @property {Partial<typeof GRAPH_WORDS>} [words]
 */

const sayPlain = value => String(Math.round(value * 100) / 100);

/**
 * Draws bars, shares or lines as text, with a legend where several kinds are in it.
 *
 * @param {ChartOptions} options
 * @returns {string} HTML; an empty chart where nothing has a value.
 */
export function chartHtml(options) {
  const { as = 'bars' } = options,
    draw = { bars: barsHtml, shares: sharesHtml, lines: linesHtml }[as];
  if (!draw) throw new Error(`a chart is drawn as bars, shares or lines, not as '${as}'`);
  return draw(options);
}

/**
 * What of the nodes has a value, as bars and shares show it.
 *
 * @param {ChartOptions} options
 * @returns {import('./graph-data.js').GraphNode[]} The smallest put together under `words.others` where there are more than `most`.
 */
export function measuredNodes({ nodes, most = Infinity, isSorted = false, words = {} }) {
  const measured = nodes.filter(({ value }) => Number.isFinite(value)),
    largest = measured.toSorted((a, b) => b.value - a.value);
  if (measured.length <= most) return isSorted ? largest : measured;
  const kept = new Set(largest.slice(0, most - 1)),
    rest = largest.slice(most - 1),
    others = {
      id: '',
      name: (words.others ?? GRAPH_WORDS.others)(rest.length),
      value: rest.reduce((sum, { value }) => sum + value, 0),
      isRest: true,
    };
  return [...(isSorted ? largest : measured).filter(node => kept.has(node)), others];
}

const nameHtml = (node, reach) => {
  const to = node.isRest ? '' : reach(node),
    name = escapeHtml(node.name ?? node.id);
  return to ? `<a ${to}>${name}</a>` : name;
};

function barsHtml(options) {
  const { kinds = [], say = sayPlain, reach = reachPath } = options,
    shown = measuredNodes(options),
    used = kindsIn(kinds, shown),
    colors = new Map(used.length > 1 ? used.map(({ id, color }) => [id, color]) : []),
    least = Math.min(0, ...shown.map(({ value }) => value)),
    range = Math.max(0, ...shown.map(({ value }) => value)) - least || 1,
    part = value => tenth(((value - least) / range) * 100);
  const rows = shown.map(node => {
    const { value } = node,
      color = colors.get(node.kind) ?? (node.isRest ? OTHER_COLOR : '');
    return (
      `<div${color ? ` style="--c:${escapeHtml(color)}"` : ''}><dt>${nameHtml(node, reach)}</dt><dd><span>` +
      `<i${value < 0 ? ' class="is-below"' : ''} style="left:${part(Math.min(0, value))}%;width:${tenth((Math.abs(value) / range) * 100)}%"></i>` +
      `<b style="left:${part(Math.max(0, value))}%">${escapeHtml(say(value))}</b></span></dd></div>`
    );
  });
  return `${legendHtml(used)}<dl class="rwf-bars">${rows.join('')}</dl>`;
}

function sharesHtml(options) {
  const { say, reach = reachPath, most = KIND_COLORS.length, words = {} } = options,
    shown = measuredNodes({ ...options, most: Math.min(most, KIND_COLORS.length), nodes: options.nodes.filter(({ value }) => value > 0) }),
    whole = shown.reduce((sum, { value }) => sum + value, 0),
    colors = shown.map((node, i) => (node.isRest ? OTHER_COLOR : colorAt(i))),
    told = shown.map(({ value }) => {
      const percent = `${tenth((value / whole) * 100)}%`;
      return say ? `${percent} · ${say(value)}` : percent;
    });
  const pieces = shown.map(
    ({ id, name, value }, i) =>
      `<i style="--share:${value / whole};--c:${colors[i]}" title="${escapeHtml(`${name ?? id}: ${told[i]}`)}"></i>`,
  );
  const names = shown.map(
    (node, i) => `<li><i style="--c:${colors[i]}"></i><span>${nameHtml(node, reach)}</span><small>${escapeHtml(told[i])}</small></li>`,
  );
  return (
    `<div class="rwf-share" role="img" aria-label="${escapeHtml(words.chart ?? GRAPH_WORDS.chart)}">${pieces.join('')}</div>` +
    `<ul class="rwf-parts">${names.join('')}</ul>`
  );
}

/**
 * @typedef {object} ChartLines Lines laid out.
 * @property {number} width In pixels, as all of it.
 * @property {number} height
 * @property {number} foot Where the lowest value stands, over the dates.
 * @property {number} right Where the last date stands.
 * @property {{ id: string, name: string, color: string, points: { x: number, y: number, node: object }[] }[]} lines One for each kind, in the
 *   order of the kinds, each from its first date to its last.
 * @property {{ y: number, name: string }[]} values Round values, from the lowest.
 * @property {{ x: number, name: string }[]} dates Round dates.
 */

/**
 * Lays out a chart of lines: plain numbers, for a drawing of one's own.
 *
 * @param {ChartOptions} options
 * @returns {ChartLines}
 */
export function layOutLines({ nodes, kinds = [], calendar = createCalendar(), say = sayPlain, width = 1000 }) {
  const measured = nodes
      .filter(({ at, value }) => at !== undefined && Number.isFinite(value))
      .map(node => ({ node, at: calendar.at(node.at) }))
      .toSorted((a, b) => a.at - b.at),
    all = measured.map(({ node }) => node),
    known = kindsIn(kinds, all),
    byKind = Map.groupBy(measured, ({ node }) => (known.some(({ id }) => id === node.kind) ? node.kind : '')),
    values = valueTicks(
      all.map(({ value }) => value),
      4,
    ),
    first = measured[0]?.at ?? 0,
    span = (measured.at(-1)?.at ?? 0) - first || 1,
    [least, greatest] = [values[0], values.at(-1)],
    named = known.filter(({ id }) => byKind.has(id)),
    left = Math.max(...values.map(value => say(value).length)) * LETTER + 10,
    // the names at the ends take at most a quarter of it; a legend has them too
    right = width - (named.length > 1 ? Math.min(width / 4, Math.max(...named.map(({ name }) => name.length)) * LETTER + 14) : 12),
    foot = TALL - FOOT,
    x = at => left + ((at - first) / span) * (right - left),
    y = value => foot - ((value - least) / (greatest - least)) * (foot - HEAD);
  const lines = [...known, { id: '', name: '', color: '' }]
    .filter(({ id }) => byKind.has(id))
    .map(kind => ({ ...kind, points: byKind.get(kind.id).map(({ node, at }) => ({ x: x(at), y: y(node.value), node })) }));
  return {
    ...{ width, height: TALL, foot, right, lines },
    values: values.map(value => ({ y: y(value), name: say(value) })),
    dates: calendar
      .ticks(first, first + span, Math.max(2, Math.floor((right - left) / DATE_WIDTH)))
      .map(({ at, name }) => ({ x: x(at), name })),
  };
}

/**
 * Round values from under the least to over the greatest. 0 is among them unless all lie far from it.
 *
 * @param {number[]} values
 * @param {number} [most=4] About so many steps.
 * @returns {number[]} At least two, evenly apart.
 */
export function valueTicks(values, most = 4) {
  let least = Math.min(...values),
    greatest = Math.max(...values);
  if (!values.length) return [0, 1];
  if (least > 0 && least < greatest * 0.6) least = 0;
  if (greatest < 0 && greatest > least * 0.6) greatest = 0;
  if (least === greatest) [least, greatest] = least ? [Math.min(0, least), Math.max(0, least)] : [0, 1];
  const step = roundUp((greatest - least) / most),
    from = Math.floor(least / step + 1e-9),
    to = Math.ceil(greatest / step - 1e-9);
  return Array.from({ length: to - from + 1 }, (_, i) => Number(((from + i) * step).toPrecision(12)));
}

function linesHtml(options) {
  const { words = {} } = options,
    { width, height, foot, right, lines, values, dates } = layOutLines(options),
    path = points => points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${tenth(x)} ${tenth(y)}`).join(''),
    left = tenth(lines.length ? Math.min(...lines.map(({ points }) => points[0].x)) : 0);
  const grid = values.map(
    ({ y, name }) =>
      `<path class="is-grid" d="M${left} ${tenth(y)}H${tenth(right)}"/><text x="${left - 8}" y="${tenth(y + 4)}" text-anchor="end">${escapeHtml(name)}</text>`,
  );
  const under = dates.map(
    ({ x, name }) =>
      `<text x="${tenth(x)}" y="${foot + 18}" text-anchor="${x < left + 20 ? 'start' : 'middle'}">${escapeHtml(name)}</text>`,
  );
  const drawn = lines.map(
    ({ color, points }) =>
      `<g${color ? ` style="--c:${escapeHtml(color)}"` : ''}><path d="${path(points)}"/>` +
      `<circle cx="${tenth(points.at(-1).x)}" cy="${tenth(points.at(-1).y)}" r="4.5"/></g>`,
  );
  const said =
    lines.length > 1
      ? namesAtEnds(lines).map(
          ({ name, x, y }) => `<text class="is-name" x="${tenth(x + 9)}" y="${tenth(y + 4)}">${escapeHtml(name)}</text>`,
        )
      : [];
  return (
    legendHtml(lines, { isLine: true }) +
    `<div class="rwf-lines"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(words.chart ?? GRAPH_WORDS.chart)}">` +
    `${grid.join('')}${under.join('')}${drawn.join('')}${said.join('')}</svg></div>`
  );
}

// The names that have room at the ends of their lines; the legend has all
function namesAtEnds(lines) {
  const said = [];
  for (const { name, points } of lines) {
    const { x, y } = points.at(-1);
    if (said.every(other => Math.abs(other.y - y) >= NAME_HEIGHT)) said.push({ name, x, y });
  }
  return said;
}

/**
 * The same numbers as a table, for a screen reader and for who wants them exactly.
 *
 * @param {ChartOptions} options What the chart was made of.
 * @returns {string} A `<table>`.
 */
export function chartTableHtml({ as, nodes, kinds = [], calendar = createCalendar(), say = sayPlain, reach = reachPath }) {
  const isDated = as === 'lines',
    nameOf = new Map(kinds.map(({ id, name }) => [id, name ?? id]));
  const rows = nodes
    .filter(({ at, value }) => Number.isFinite(value) && (!isDated || at !== undefined))
    .map(node => {
      const cells = isDated
        ? [escapeHtml(calendar.say(node.at)), ...(nameOf.size > 1 ? [escapeHtml(nameOf.get(node.kind) ?? '')] : [])]
        : [nameHtml(node, reach)];
      return `<tr>${[...cells, escapeHtml(say(node.value))].map(cell => `<td>${cell}</td>`).join('')}</tr>`;
    });
  return `<table><tbody>${rows.join('')}</tbody></table>`;
}

const tenth = value => Math.round(value * 10) / 10;
