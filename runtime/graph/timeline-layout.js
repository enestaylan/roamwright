/**
 * Where everything stands on a timeline: along it by when it was, one row under the other where two would lie on each other. What finds no
 * room in the rows there are is a mark, until one comes closer. Plain numbers, for a drawing of one's own; `timeline.js` draws it.
 *
 * ```js
 * import { layOutTimeline } from 'roamwright/runtime/graph/timeline-layout.js';
 *
 * const { items, rows } = layOutTimeline({
 *   nodes: [{ id: 'wall', name: 'The wall is built', at: 21, until: 26 }, { id: 'flood', name: 'The great flood', at: 24 }],
 *   scale: 40, // pixels to a year
 * });
 * console.log(rows, items[1].x, items[1].row);
 * ```
 *
 * @module
 * @level page
 * @need when things were, side by side
 */

import { createCalendar } from './calendar.js';

const LETTER = 7; // how wide a letter of a name is, about
const POINT = 11; // how wide what lasts no time is
const APART = 12; // between two in a row

/**
 * @typedef {object} TimelineItem
 * @property {import('./graph-data.js').GraphNode} node What it is.
 * @property {number} start When it began, as a number of the calendar's largest unit.
 * @property {number} end When it ended; the same for what lasted no time.
 * @property {number} x Its left side, in pixels from the moment 0.
 * @property {number} width How wide it is.
 * @property {number} row Its row, from 0; -1 for what found no room.
 * @property {boolean} isInside Whether its name fits within it.
 */

/**
 * What of the nodes has a date, in order.
 *
 * @param {import('./graph-data.js').GraphNode[]} nodes Those with an `at`, and `until` where they lasted.
 * @param {import('./calendar.js').Calendar} [calendar] Reads the dates.
 * @returns {{ node: import('./graph-data.js').GraphNode, start: number, end: number }[]}
 */
export function datedNodes(nodes, calendar = createCalendar()) {
  return nodes
    .filter(({ at }) => at !== undefined)
    .map(node => {
      const start = calendar.at(node.at);
      return { node, start, end: Math.max(start, node.until === undefined ? start : calendar.at(node.until)) };
    })
    .toSorted((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * Lays a timeline out for one zoom. What is seen of it is the caller's concern, so that moving along it changes no row.
 *
 * @param {object} options
 * @param {import('./graph-data.js').GraphNode[]} options.nodes What is on it: nodes with `at`, and `until` where they lasted.
 * @param {number} options.scale Pixels to one of the calendar's largest unit.
 * @param {import('./calendar.js').Calendar} [options.calendar] Reads the dates.
 * @param {number} [options.most=12] The most rows.
 * @param {(node: object) => number} [options.widthOf] How wide a node's name is, in pixels.
 * @returns {{ items: TimelineItem[], rows: number }}
 */
export function layOutTimeline({ nodes, scale, calendar, most = 12, widthOf = ({ name, id }) => (name ?? id).length * LETTER + 10 }) {
  const ends = []; // where each row is free again
  const items = datedNodes(nodes, calendar).map(({ node, start, end }) => {
    const long = (end - start) * scale,
      width = Math.max(POINT, long),
      x = start * scale - (long < POINT ? POINT / 2 : 0),
      name = widthOf(node),
      isInside = width >= name + 8,
      free = x + (isInside ? width : width + name) + APART;
    let row = ends.findIndex(taken => taken <= x);
    if (row < 0) row = ends.length < most ? ends.length : -1;
    if (row >= 0) ends[row] = free;
    return { node, start, end, x, width, row, isInside };
  });
  return { items, rows: ends.length };
}
