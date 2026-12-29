/**
 * The words a graph's page says of itself, in English. A world in another language, or with other names for things, gives its own.
 * @module
 *
 * ```js
 * const words = { ...GRAPH_WORDS, search: 'Suche' };
 * ```
 *
 * @level page
 * @need a graph's page in another language
 */

/** Each may be replaced by the `words` of a page or a view; those with a number or a name in them are functions. */
export const GRAPH_WORDS = Object.freeze({
  search: 'Find by name…',
  nothing: 'Nothing here answers to that',
  upTo: 'Up to', // before the choice of a step
  since: (/** @type {string} */ step) => `First in ${step}`,
  open: 'Open its page',
  openAs: (/** @type {string} */ kind) => `Open its page · ${kind}`, // one of several pages, by its kind
  close: 'Close',
  kinds: 'Kinds shown',
  drawing: (/** @type {number} */ nodes, /** @type {number} */ links) => `A graph of ${nodes} names and ${links} links between them`,
  laying: 'Laying out the graph…',
  failed: 'The graph could not be laid out.',
  zoomIn: 'Closer',
  zoomOut: 'Further away',
  fit: 'Show it all',
  ties: 'Who knows whom',
  tieList: 'Read the ties',
  tree: 'Who stands under whom',
  treeList: 'Read it as a list',
  timeline: 'A timeline',
  timelineList: 'Read it as a list',
  more: (/** @type {number} */ count) => `and ${count} more, closer or in the list`, // what a timeline has no room for
  undated: 'Nothing here has a date',
  chart: 'A chart',
  chartTable: 'Read it as a table',
  others: (/** @type {number} */ count) => `${count} others`, // the smallest of a chart, put together
});
