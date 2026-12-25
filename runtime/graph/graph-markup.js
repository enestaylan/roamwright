/**
 * The markup of a graph's page: its frame, the legend, what the search finds and the card of the chosen node, each a function from plain
 * data to HTML in which every word is escaped. Any of them can stand on a page of one's own, and any can be replaced: the others then use
 * the one given.
 *
 * ```js
 * import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
 * import { createGraphParts } from 'roamwright/runtime/graph/graph-markup.js';
 *
 * const graph = createGraph({
 *   kinds: [{ id: 'ship', name: 'Ship', plural: 'Ships' }],
 *   nodes: [{ id: 'lantern', kind: 'ship', name: 'Far Lantern' }, { id: 'wren', kind: 'ship', name: 'The Wren' }],
 *   links: [{ from: 'wren', says: 'sails behind', to: 'lantern' }],
 * });
 * const part = createGraphParts({ graph, parts: { chip: node => `<em>${node.name}</em>` } });
 * document.body.innerHTML = part.card(graph.nodes[0]); // its name, "The Wren sails behind Far Lantern", and its neighbours as given
 * ```
 *
 * @module
 * @level page
 * @need a legend, a search's results or a card beside a drawing
 */

import { escapeHtml } from '../pages/html-text.js';
import { OTHER_COLOR } from '../pages/page-theme.js';
import { GRAPH_WORDS } from './graph-words.js';

/**
 * @typedef {object} GraphParts
 * @property {(kindId: string) => string} dot A kind's colour, as a dot.
 * @property {(counts: Map<string, number>, kindsOff?: Set<string>) => string} legend A button for each kind that has nodes, pressed while it
 *   is shown.
 * @property {(node: object, isPicked: boolean) => string} result One thing the search found.
 * @property {(found: { node: object }[], picked: number) => string} results All of them, or the words for none.
 * @property {(page: { path: string }, words: string) => string} link A link to a node's own page.
 * @property {(from: object, link: object, to: object) => string} sentence What one is to the other, with where it is told.
 * @property {(node: object) => string} chip A neighbour, as a button that chooses it.
 * @property {(node: object, options?: { shown?: import('./graph-data.js').GraphShown }) => string} card The chosen node: its kind and first
 *   step, name and line, its pages, its links in words, and its neighbours by kind.
 * @property {() => string} page The frame: search, steps, legend, the drawing's place and the card's.
 */

/**
 * Makes the parts of a graph's page.
 *
 * @param {object} options
 * @param {import('./graph-data.js').Graph} options.graph
 * @param {Partial<GraphParts>} [options.parts={}] Those a world draws itself.
 * @param {Partial<typeof GRAPH_WORDS>} [options.words={}] Its words.
 * @param {{ value: number, name: string }[]} [options.steps=[]] The steps of the tale, from the first; none: the page has no choice of them.
 * @param {(path: string) => string} [options.href] A page's path as a link's address (the path itself when left out).
 * @returns {GraphParts}
 */
export function createGraphParts({ graph, parts = {}, words = {}, steps = [], href = path => path }) {
  const say = { ...GRAPH_WORDS, ...words },
    kindOf = id => graph.kind(id) ?? { id, name: id, plural: id, color: OTHER_COLOR };

  /** @type {GraphParts} */
  const own = {
    dot: id => `<i class="rwg-dot" style="background:${escapeHtml(kindOf(id).color)}"></i>`,

    legend: (counts, kindsOff = new Set()) =>
      graph.kinds
        .filter(({ id }) => counts.get(id))
        .map(
          ({ id, plural }) =>
            `<button type="button" data-kind="${escapeHtml(id)}" aria-pressed="${!kindsOff.has(id)}">${part.dot(id)}${escapeHtml(plural)} <small>${counts.get(id)}</small></button>`,
        )
        .join(''),

    result: (node, isPicked) =>
      `<li><button type="button" data-node="${escapeHtml(node.id)}" class="${isPicked ? 'is-picked' : ''}">${part.dot(node.kind)}<b>${escapeHtml(node.name)}</b><small>${escapeHtml(kindOf(node.kind).name)}</small></button></li>`,

    results: (found, picked) =>
      found.map(({ node }, i) => part.result(node, i === picked)).join('') || `<li class="rwg-none">${escapeHtml(say.nothing)}</li>`,

    link: ({ path }, text) =>
      `<a class="rwg-open" href="${escapeHtml(href(path))}" data-open="${escapeHtml(path)}">${escapeHtml(text)} →</a>`,

    sentence: (from, link, to) =>
      `<li><b>${escapeHtml(from.name)}</b> ${escapeHtml(link.says)} <b>${escapeHtml(to.name)}</b>${link.source ? ` <small>${escapeHtml(link.source)}</small>` : ''}</li>`,

    chip: node =>
      `<button type="button" data-node="${escapeHtml(node.id)}">${part.dot(node.kind)}<span>${escapeHtml(node.name)}</span></button>`,

    card(node, { shown = null } = {}) {
      const groups = graph.neighbours(node.index, { shown }),
        step = steps.find(({ value }) => value === node.since),
        sentences = groups
          .flatMap(({ items }) => items)
          .filter(({ link }) => link.says)
          .map(({ link }) => part.sentence(graph.nodes[link.from], link, graph.nodes[link.to])),
        pages = node.pages.map(page =>
          part.link(page, page.name ?? (node.pages.length > 1 ? say.openAs(kindOf(page.kind).name) : say.open)),
        );
      return (
        `<button class="rwg-close" type="button" aria-label="${escapeHtml(say.close)}">×</button>` +
        `<div class="rwg-kind">${part.dot(node.kind)}${escapeHtml(kindOf(node.kind).name)}${step ? ` · ${escapeHtml(say.since(step.name))}` : ''}</div>` +
        `<h3>${escapeHtml(node.name)}</h3>` +
        (node.text ? `<p>${escapeHtml(node.text)}</p>` : '') +
        (pages.length ? `<div class="rwg-pages">${pages.join('')}</div>` : '') +
        (sentences.length ? `<ul class="rwg-sentences">${sentences.join('')}</ul>` : '') +
        groups
          .map(
            ({ kind, items }) =>
              `<h4>${escapeHtml(kindOf(kind).plural)} · ${items.length}</h4><div class="rwg-chips">${items.map(item => part.chip(item.node)).join('')}</div>`,
          )
          .join('')
      );
    },

    page: () =>
      `<div class="rwg-bar"><div class="rwg-find"><input type="search" autocomplete="off" spellcheck="false" aria-label="${escapeHtml(say.search)}" placeholder="${escapeHtml(say.search)}" /><ul class="rwg-results" hidden></ul></div>` +
      (steps.length
        ? `<label class="rwg-steps">${escapeHtml(say.upTo)} <select>${steps.map(({ value, name }) => `<option value="${escapeHtml(value)}">${escapeHtml(name)}</option>`).join('')}</select></label>`
        : '') +
      `<div class="rwg-legend" role="group" aria-label="${escapeHtml(say.kinds)}"></div></div>` +
      `<div class="rwg-stage"><aside class="rwg-card" hidden></aside></div>`,
  };
  const part = { ...own, ...parts };
  return part;
}
