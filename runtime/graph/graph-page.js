/**
 * A whole page of a graph: the drawing (`graph-view.js`) with a search that forgives a slip, a choice of how far into the tale to show, a
 * legend that turns each kind on and off, and a card for the chosen node: what it is, its own page, what others are to it, its neighbours.
 *
 * ```js
 * import { createGraphPage } from 'roamwright/runtime/graph/graph-page.js';
 *
 * const page = createGraphPage({
 *   root: document.body, // the page fills it
 *   kinds: [{ id: 'ship', name: 'Ship', plural: 'Ships' }, { id: 'port', name: 'Port', plural: 'Ports' }],
 *   nodes: [
 *     { id: 'lantern', kind: 'ship', name: 'Far Lantern', path: 'wiki/ship/far-lantern' },
 *     { id: 'ring', kind: 'port', name: 'The Ring', since: 2 },
 *   ],
 *   links: [{ from: 'lantern', says: 'was built at', to: 'ring' }],
 *   steps: [{ value: 1, name: 'Year 1' }, { value: 2, name: 'Year 2' }],
 * });
 * page.choose('lantern');
 * ```
 *
 * A graph of a wiki's articles is `createGraphPage({ root, ...graphOfWiki(catalog) })`.
 *
 * @module
 * @level page
 * @need a graph that visitors search and walk
 */

import { applyPageTheme } from '../pages/page-theme.js';
import { createGraph } from './graph-data.js';
import { createGraphParts } from './graph-markup.js';
import { addGraphPageStyle } from './graph-style.js';
import { createGraphView } from './graph-view.js';
import { GRAPH_WORDS } from './graph-words.js';

const RESULTS = 8;
const NARROW = 560; // a page narrower than this shows the card below the graph (as the stylesheet's container query does)
const BLUR_WAIT = 150; // so that a press on a result is heard before the list goes

/**
 * Makes a graph's page.
 *
 * @param {Omit<import('./graph-view.js').GraphViewOptions, 'graph' | 'room' | 'onChoose'> & {
 *   graph?: import('./graph-data.js').Graph,
 *   nodes?: import('./graph-data.js').GraphNode[],
 *   links?: import('./graph-data.js').GraphLink[],
 *   kinds?: import('./graph-data.js').GraphKind[],
 *   linkWeights?: Record<string, number>,
 *   steps?: { value: number, name: string }[],
 *   href?: (path: string) => string,
 *   onOpen?: (path: string, event: Event) => boolean | void,
 *   onChoose?: (node: object | null) => void,
 *   parts?: Partial<import('./graph-markup.js').GraphParts>,
 * }} options What `createGraphView` takes, and: `graph`, or the `nodes`, `links`, `kinds` and `linkWeights` that `createGraph` makes one of;
 *   `steps`, the steps of the tale from the first (`step` is then the one shown first, the last when left out); `href`, a page's path as a
 *   link's address; `onOpen`, which follows a link to a node's page itself, and returns false to leave it to the browser; `parts`, what of
 *   the markup a world draws itself.
 * @returns {GraphPage}
 */
export function createGraphPage(options) {
  return new GraphPage(options);
}

/** A graph's page; {@link createGraphPage} makes one. */
export class GraphPage {
  /**
   * @param {Parameters<typeof createGraphPage>[0]} options As {@link createGraphPage} takes them; `words` and `theme` are the whole page's,
   *   and `host` is the window it stands in.
   */
  constructor(options) {
    const { root, nodes, links, kinds, linkWeights, graph = createGraph({ nodes, links, kinds, linkWeights }) } = options,
      { steps = [], step = steps.at(-1)?.value, parts, words, href, theme = {}, host = globalThis } = options;
    this.graph = graph;
    this._host = host;
    this._onOpen = options.onOpen ?? null;
    this._onChoose = options.onChoose ?? (() => {});
    this._step = step;
    this._kindsOff = new Set(options.kindsOff);
    this._found = [];
    this._picked = 0;
    /** @type {import('./graph-markup.js').GraphParts} The parts it is drawn with, a world's own among them. */
    this.parts = createGraphParts({ graph, parts, words, steps, href });
    addGraphPageStyle(host.document);
    /** @type {HTMLElement} The element that was given. */
    this.element = root;
    root.classList.add('rw-graph');
    applyPageTheme(root, theme);
    root.innerHTML = this.parts.page();
    this._field = root.querySelector('.rwg-find input');
    this._results = root.querySelector('.rwg-results');
    this._steps = root.querySelector('.rwg-steps select');
    this._legend = root.querySelector('.rwg-legend');
    this._card = root.querySelector('.rwg-card');
    if (this._steps) this._steps.value = String(step);
    this._drawLegend();
    this._listen();
    /** The drawing. */
    this.view = createGraphView({
      ...options,
      root: root.querySelector('.rwg-stage'),
      graph,
      step,
      kindsOff: this._kindsOff,
      theme: {},
      words: { ...GRAPH_WORDS, ...words },
      room: () => this._cardRoom(),
      onChoose: node => {
        this._drawCard(node);
        this._onChoose(node);
      },
    });
  }

  /**
   * Chooses a node, as a press on it does.
   *
   * @param {string | null} id Null chooses none.
   */
  choose(id) {
    this.view.choose(id);
  }

  /**
   * Shows the graph up to a step, or without some kinds.
   *
   * @param {{ step?: number, kindsOff?: Iterable<string> }} what
   */
  show({ step = this._step, kindsOff = this._kindsOff }) {
    this._step = step;
    this._kindsOff = new Set(kindsOff);
    if (this._steps) this._steps.value = String(step);
    this.view.show({ step, kindsOff: this._kindsOff });
    this._drawLegend();
    this._drawCard(this.view.chosen);
    this._search();
  }

  /** Reads its size and look anew: after a change of theme, or once a typeface has come. */
  refresh() {
    this.view.refresh();
  }

  /** Empties the element it was given. */
  destroy() {
    this.view.destroy();
    this.element.innerHTML = '';
    this.element.classList.remove('rw-graph');
  }

  _drawLegend() {
    const counts = new Map(),
      { nodes } = this.graph.shown({ step: this._step });
    for (const { kind, index } of this.graph.nodes) if (nodes[index]) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    this._legend.innerHTML = this.parts.legend(counts, this._kindsOff);
  }

  _drawCard(node) {
    this._card.innerHTML = node ? this.parts.card(node, { shown: this.view.shown }) : '';
    this._card.hidden = !node;
    this._card.scrollTop = 0;
  }

  // What the card takes of the drawing: its side, or its foot on a narrow page
  _cardRoom() {
    const { hidden, offsetWidth, offsetHeight } = this._card;
    if (hidden) return { right: 0, below: 0 };
    return this.view.width < NARROW ? { right: 0, below: offsetHeight + 8 } : { right: offsetWidth + 12, below: 0 };
  }

  _listen() {
    this._steps?.addEventListener('change', () => this.show({ step: Number(this._steps.value) }));
    this._legend.addEventListener('click', event => {
      const kind = event.target.closest('button[data-kind]')?.dataset.kind;
      if (kind === undefined) return;
      const kindsOff = new Set(this._kindsOff);
      if (!kindsOff.delete(kind)) kindsOff.add(kind);
      this.show({ kindsOff });
      this._legend.querySelector(`button[data-kind="${kind}"]`)?.focus(); // the legend was drawn anew
    });
    this._card.addEventListener('click', event => this._pressCard(event));
    this._results.addEventListener('pointerdown', event => event.preventDefault()); // keeps the field focused until the choice is made
    this._results.addEventListener('click', event => {
      const id = event.target.closest('button[data-node]')?.dataset.node;
      if (id !== undefined) this._take(id);
    });
    this._field.addEventListener('input', () => this._search());
    this._field.addEventListener('focus', () => this._search());
    // the field may have been entered again by then
    this._field.addEventListener('blur', () =>
      this._host.setTimeout(() => {
        if (this._host.document.activeElement !== this._field) this._results.hidden = true;
      }, BLUR_WAIT),
    );
    this._field.addEventListener('keydown', event => this._pressKey(event));
  }

  _pressCard(event) {
    if (event.target.closest('.rwg-close')) return this.choose(null);
    const id = event.target.closest('button[data-node]')?.dataset.node;
    if (id !== undefined) return this.choose(id);
    const link = event.target.closest('a[data-open]'),
      isPlain = !(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
    if (link && this._onOpen && isPlain && this._onOpen(link.dataset.open, event) !== false) event.preventDefault();
  }

  _pressKey(event) {
    const { key } = event;
    if (key === 'Escape' && !this._field.value) return; // left to the world: it may close the page
    event.stopPropagation(); // what is typed is not the world's keys
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      this._pick(this._picked + (key === 'ArrowDown' ? 1 : -1));
    } else if (key === 'Enter' && this._found.length) this._take(this._found[this._picked].node.id);
    else if (key === 'Escape') {
      this._field.value = '';
      this._search();
    }
  }

  _search() {
    const query = this._field.value.trim();
    this._found = query ? this.graph.find(query, { nodes: this.view.shown.nodes, limit: RESULTS }) : [];
    this._picked = 0;
    const isOpen = !!query && this._host.document.activeElement === this._field;
    if (isOpen) this._results.innerHTML = this.parts.results(this._found, 0);
    this._results.hidden = !isOpen;
  }

  _pick(next) {
    if (!this._found.length) return;
    this._picked = (next + this._found.length) % this._found.length;
    this._results.innerHTML = this.parts.results(this._found, this._picked);
  }

  _take(id) {
    this.choose(id);
    this._results.hidden = true;
    this._field.blur();
  }
}
