/**
 * Things and the links between them, as one graph: people and what they are to each other, streets and what stands in them, ideas and what
 * they come from. The same nodes and links are the data of every drawing in this folder; what is here works without a document, so a build,
 * a worker or a test can ask it too.
 *
 * ```js
 * import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
 *
 * const graph = createGraph({
 *   kinds: [{ id: 'ship', name: 'Ship', plural: 'Ships' }, { id: 'port', name: 'Port', plural: 'Ports' }],
 *   nodes: [
 *     { id: 'lantern', kind: 'ship', name: 'Far Lantern' },
 *     { id: 'ring', kind: 'port', name: 'The Ring', text: 'Where every ship is built.' },
 *   ],
 *   links: [{ from: 'lantern', says: 'was built at', to: 'ring', source: 'Yard book, 61' }],
 * });
 * graph.find('lantrn')[0].node.id; // 'lantern', by near spelling
 * graph.neighbours(0); // [{ kind: 'port', items: [{ node: The Ring, link: 'was built at' }] }]
 * ```
 *
 * @module
 * @level page
 * @need who or what is linked to a thing, and which things a word finds
 */

import { colorAt } from '../pages/page-theme.js';
import { fuzzyScore, searchWords } from '../search/search.js';

/**
 * @typedef {object} GraphNode A thing. A world may add fields of its own for what it draws itself; they are kept.
 * @property {string} id Unique id.
 * @property {string} [kind] The id of its kind.
 * @property {string} [name] Its name (its id when left out).
 * @property {string} [text] A line about it.
 * @property {string} [path] The address of its own page, if it has one.
 * @property {{ kind: string, path: string, name?: string }[]} [pages] Every page it has, when there are several (one thing that is written of
 *   as a person and as a god): its card links to each by its name, else by its kind. Left out: its `path`, if any.
 * @property {import('./calendar.js').Moment} [at] When it was, for a timeline and a chart of lines: a number, or a date from the largest unit down.
 * @property {import('./calendar.js').Moment} [until] When it ended, if it lasted.
 * @property {number} [value] How much it is, for a chart.
 * @property {number} [since=1] The step of the tale it first shows at (a volume, an age, a year): see `steps` of the page.
 */

/**
 * @typedef {object} GraphLink What two things are to each other.
 * @property {string} from One end's id.
 * @property {string} to The other end's id.
 * @property {string} [says] The words between the two names, read from `from` to `to`: "serves", "was built at".
 * @property {string} [kind] A name for links of a sort, weighed by `linkWeights`.
 * @property {string} [source] Where it is told, shown after its words.
 * @property {number} [since] The step it first shows at; never before either end (the later of the two when left out).
 */

/**
 * @typedef {object} GraphKind A kind of node, named by the world.
 * @property {string} id Its id, which a node's `kind` names.
 * @property {string} [name] What one of them is called (its id when left out).
 * @property {string} [plural] What several are called (its name when left out).
 * @property {string} [color] What they are drawn in (one of the page's own colours when left out).
 */

/** @typedef {{ nodes: Uint8Array, links: Uint8Array }} GraphShown What is shown: 1 for each node and each link that is. */

/**
 * Makes a graph.
 *
 * @param {object} options
 * @param {GraphNode[]} options.nodes The nodes; a repeated id keeps its first.
 * @param {GraphLink[]} [options.links=[]] The links; one whose end is missing, which joins a node to itself, or which repeats a joined pair
 *   (either way round) is dropped, the first kept.
 * @param {GraphKind[]} [options.kinds=[]] The kinds, in the order of the legend; one that only a node names is added after them.
 * @param {Record<string, number>} [options.linkWeights={}] How hard each kind of link pulls its ends together in the layout (1 when not named):
 *   a kind that hundreds share should pull lightly.
 * @returns {Graph}
 */
export function createGraph(options) {
  return new Graph(options);
}

/** A graph; {@link createGraph} makes one. */
export class Graph {
  /** @param {Parameters<typeof createGraph>[0]} options */
  constructor({ nodes, links = [], kinds = [], linkWeights = {} }) {
    /** @type {Map<string, number>} Each node's place in `nodes`, by its id. */
    this.indexOf = new Map();
    /** @type {(Required<GraphNode> & { index: number, degree: number })[]} The nodes, each with its index and its number of links. */
    this.nodes = [];
    for (const node of nodes) {
      if (!node?.id || this.indexOf.has(node.id)) continue;
      const index = this.nodes.length;
      this.indexOf.set(node.id, index);
      this.nodes.push({
        ...node,
        kind: node.kind ?? '',
        name: node.name ?? node.id,
        text: node.text ?? '',
        path: node.path ?? null,
        pages: pagesOf(node),
        since: node.since ?? 1,
        index,
        degree: 0,
      });
    }
    /** @type {{ from: number, to: number, kind: string, says: string, source: string, since: number, weight: number }[]} The links, by the nodes' indices. */
    this.links = [];
    /** @type {number[][]} Each node's links, as places in `links`. */
    this.around = this.nodes.map(() => []);
    const joined = new Set();
    for (const link of links) {
      const from = this.indexOf.get(link.from),
        to = this.indexOf.get(link.to);
      if (from === undefined || to === undefined || from === to) continue;
      const pair = Math.min(from, to) * this.nodes.length + Math.max(from, to);
      if (joined.has(pair)) continue;
      joined.add(pair);
      for (const end of [from, to]) {
        this.around[end].push(this.links.length);
        this.nodes[end].degree++;
      }
      this.links.push({
        from,
        to,
        kind: link.kind ?? '',
        says: link.says ?? '',
        source: link.source ?? '',
        since: Math.max(link.since ?? 1, this.nodes[from].since, this.nodes[to].since),
        weight: linkWeights[link.kind] ?? 1,
      });
    }
    const named = new Set(kinds.map(({ id }) => id)),
      met = [...new Set(this.nodes.map(node => node.kind))].filter(id => id && !named.has(id)).map(id => ({ id }));
    /** @type {Required<GraphKind>[]} The kinds in the order of the legend, every field filled in. */
    this.kinds = [...kinds, ...met].map(({ id, name = id, plural = name, color, ...more }, i) => ({
      ...more,
      id,
      name,
      plural,
      color: color ?? colorAt(i),
    }));
    this._kindById = new Map(this.kinds.map(kind => [kind.id, kind]));
    this._words = null;
  }

  /**
   * What is known of a kind.
   *
   * @param {string} id Its id.
   * @returns {Required<GraphKind> | undefined}
   */
  kind(id) {
    return this._kindById.get(id);
  }

  /**
   * What is shown at a step of the tale.
   *
   * @param {{ step?: number, kindsOff?: Iterable<string> }} [options] `step`: the furthest step shown (every one when left out); `kindsOff`:
   *   kinds that are hidden.
   * @returns {GraphShown} A link shows where both its ends do.
   */
  shown({ step = Infinity, kindsOff = [] } = {}) {
    const off = new Set(kindsOff);
    const nodes = Uint8Array.from(this.nodes, node => (node.since <= step && !off.has(node.kind) ? 1 : 0));
    const links = Uint8Array.from(this.links, link => (nodes[link.from] && nodes[link.to] && link.since <= step ? 1 : 0));
    return { nodes, links };
  }

  /**
   * The nodes a query finds.
   *
   * @param {string} query What was typed; each word may be misspelt a little, or half typed.
   * @param {{ nodes?: Uint8Array, limit?: number }} [options] `nodes`: only these (from `shown`); `limit`: at most this many.
   * @returns {{ node: object, score: number }[]} The best first; of equals, the one with more links.
   */
  find(query, { nodes = null, limit = 8 } = {}) {
    const asked = searchWords(query);
    if (!asked.length) return [];
    this._words ??= this.nodes.map(node => ({
      name: searchWords(node.name),
      rest: searchWords(`${this.kind(node.kind)?.name ?? ''} ${node.text}`),
    }));
    const found = [];
    this._words.forEach(({ name, rest }, i) => {
      if (nodes && !nodes[i]) return;
      const score = fuzzyScore(asked, name, rest);
      if (score > 0) found.push({ node: this.nodes[i], score });
    });
    found.sort((p, q) => q.score - p.score || q.node.degree - p.node.degree || p.node.name.localeCompare(q.node.name));
    return found.slice(0, limit);
  }

  /**
   * What a node is linked to, by kind.
   *
   * @param {number} index The node.
   * @param {{ shown?: GraphShown }} [options] `shown`: only what is shown.
   * @returns {{ kind: string, items: { node: object, link: object }[] }[]} The kinds in the legend's order, each by name.
   */
  neighbours(index, { shown = null } = {}) {
    const groups = new Map(this.kinds.map(({ id }) => [id, []]));
    for (const l of this.around[index] ?? []) {
      if (shown && !shown.links[l]) continue;
      const link = this.links[l],
        node = this.nodes[link.from === index ? link.to : link.from];
      if (!groups.has(node.kind)) groups.set(node.kind, []);
      groups.get(node.kind).push({ node, link });
    }
    return [...groups]
      .filter(([, items]) => items.length)
      .map(([kind, items]) => ({ kind, items: items.sort((p, q) => p.node.name.localeCompare(q.node.name)) }));
  }

  /**
   * What `layOutGraph` takes for the graph at a step: its nodes numbered anew from 0, each with the room it is drawn in. The same graph gives
   * the same input, and so the same picture, anywhere: a build can lay it out once and hand the page the finished `places`.
   *
   * @param {object} [options] More of `layOutGraph`'s options (`scaling`, `iterations`, `linLog`, …), and:
   * @param {number} [options.step] The furthest step shown (every one when left out).
   * @param {(node: object) => number} [options.radius] Each node's radius as it is drawn, in pixels of the whole picture.
   * @returns {{ members: Uint32Array, input: Parameters<typeof import('./graph-layout.js').layOutGraph>[0] }} `members[i]`: the place in
   *   `nodes` of the layout's node `i`.
   */
  layoutInput({ step = Infinity, radius = node => nodeRadius(node.degree), ...options } = {}) {
    const shown = this.shown({ step }),
      members = Uint32Array.from(this.nodes.keys()).filter(i => shown.nodes[i]),
      place = new Uint32Array(this.nodes.length);
    members.forEach((member, i) => (place[member] = i));
    const links = this.links.filter((_, l) => shown.links[l]),
      unitsPerPixel = (LAYOUT_UNITS_PER_PIXEL * (options.scaling ?? 10) * Math.sqrt(Math.max(members.length, 1))) / 400;
    return {
      members,
      input: {
        count: members.length,
        from: Uint32Array.from(links, link => place[link.from]),
        to: Uint32Array.from(links, link => place[link.to]),
        weight: Float32Array.from(links, link => link.weight),
        size: Float32Array.from(members, i => radius(this.nodes[i]) * unitsPerPixel),
        iterations: 320,
        spread: 60,
        ...options,
      },
    };
  }
}

const LAYOUT_UNITS_PER_PIXEL = 1.6; // about how many layout units a pixel of the whole picture spans, per unit of `scaling`

const pagesOf = node => node.pages ?? (node.path ? [{ kind: node.kind ?? '', path: node.path }] : []);

/**
 * A node's radius by how many links it has: its area grows with them.
 *
 * @param {number} degree Its number of links.
 * @param {{ least?: number, largest?: number, most?: number }} [options] The radius of a lone node, and that of one with `most` links or more.
 * @returns {number}
 */
export function nodeRadius(degree, { least = 2.5, largest = 14, most = 120 } = {}) {
  return least + (largest - least) * Math.sqrt(Math.min(degree, most) / most);
}

/**
 * Joins namesakes: nodes whose names are the same once written plainly (case, accents, punctuation and a leading "the" set aside) become one,
 * as a world often writes of one thing on two pages. The joined node keeps the kind, id and text of the one whose kind comes first in
 * `prefer` (else the one with the most links; the first given, on a draw), the earliest `since` of any and the pages of all; their links are
 * moved onto it.
 *
 * @param {{ nodes: GraphNode[], links: GraphLink[] }} graph The plain lists, unchanged.
 * @param {{ apart?: Iterable<string>, prefer?: string[] }} [options] `apart`: names of different things that truly share a name; `prefer`:
 *   kinds from the one a joined node most wants to be; kinds not named come after them.
 * @returns {{ nodes: GraphNode[], links: GraphLink[] }} New lists, for {@link createGraph}, which drops what now repeats.
 */
export function joinNamesakes({ nodes, links }, { apart = [], prefer = [] } = {}) {
  const plain = name => searchWords(String(name)).join(' ').replace(/^the /, '');
  const kept = new Set([...apart].map(plain)),
    degree = new Map(),
    byName = new Map();
  for (const { from, to } of links) for (const id of [from, to]) degree.set(id, (degree.get(id) ?? 0) + 1);
  for (const node of nodes) {
    const name = plain(node.name ?? node.id);
    if (!name || kept.has(name)) continue;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(node);
  }
  const rank = ({ kind }) => (prefer.includes(kind) ? prefer.indexOf(kind) : prefer.length),
    tied = ({ id }) => degree.get(id) ?? 0;
  const into = new Map(), // a joined node's id -> the id it joined
    made = new Map(); // the keeper's id -> the node made
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const [keeper, ...others] = [...group].sort((one, other) => rank(one) - rank(other) || tied(other) - tied(one)),
      pages = [...new Map([keeper, ...others].flatMap(pagesOf).map(page => [page.path, page])).values()];
    made.set(keeper.id, { ...keeper, since: Math.min(...group.map(node => node.since ?? 1)), pages });
    for (const { id } of others) into.set(id, keeper.id);
  }
  return {
    nodes: nodes.filter(({ id }) => !into.has(id)).map(node => made.get(node.id) ?? node),
    links: links.map(link => ({ ...link, from: into.get(link.from) ?? link.from, to: into.get(link.to) ?? link.to })),
  };
}
