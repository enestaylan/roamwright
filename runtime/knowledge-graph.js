/**
 * A world's knowledge as one graph: its people, places, events and ideas as nodes, and what ties them as edges. Builds the
 * graph a knowledge-graph page draws from plain lists: drops edges whose ends are missing and repeats of a pair, counts each
 * node's ties, finds nodes by fuzzy search, groups a node's neighbours by kind, and says what is shown for a chosen part of
 * the tale (`book`) and the kinds switched off.
 *
 * Worker-safe: plain data in and out.
 * @module
 */

import { fuzzyScore, searchWords } from './search.js';

/**
 * @typedef {object} KnowledgeNode
 * @property {string} id Unique id.
 * @property {string} kind Its kind (a key of the page's `kinds`): `person`, `place`, `event`, ….
 * @property {string} label Its name.
 * @property {string} [text] A line about it.
 * @property {string} [path] The address of its own page, if it has one.
 * @property {Array<{ kind: string, path: string }>} [pages] Every page it has, when it has more than one (one thing the world
 *   writes of as a person and as a god): the card links to each, named by its kind. Left out: its `path`, if any.
 * @property {number} [book=1] When in the tale it first matters (a book, a volume, an age): shown only once the reader is that far.
 */

/**
 * @typedef {object} KnowledgeEdge
 * @property {string} from One end's id.
 * @property {string} to The other end's id.
 * @property {string} [kind] What ties them (`cast`, `home`, `race`, …), weighed by the page's `edgeWeights`.
 * @property {string} [label] Words for the tie, read from `from` to `to` ("serves", "loves").
 * @property {number} [book] When the tie first matters; never before either end (defaults to the later of the two).
 */

/**
 * Builds the graph.
 *
 * @param {object} options
 * @param {KnowledgeNode[]} options.nodes The nodes; a repeated id keeps its first.
 * @param {KnowledgeEdge[]} options.edges The edges; one whose end is missing, which joins a node to itself, or which repeats a
 *   joined pair (either way round) is dropped, the first kept.
 * @param {Record<string, number>} [options.edgeWeights={}] The layout's pull of each edge kind (1 when not named): a light kind
 *   (a shared people or faction, held by hundreds) holds its ends less close.
 * @param {Record<string, string>} [options.kindNames={}] Each kind's name as words, searched beside a node's text.
 * @returns {KnowledgeGraph}
 */
export function createKnowledgeGraph({ nodes, edges, edgeWeights = {}, kindNames = {} }) {
  const indexOf = new Map();
  const list = [];
  for (const node of nodes) {
    if (!node?.id || indexOf.has(node.id)) continue;
    indexOf.set(node.id, list.length);
    list.push({
      id: node.id,
      kind: node.kind,
      label: node.label ?? node.id,
      text: node.text ?? '',
      path: node.path ?? null,
      pages: node.pages ?? (node.path ? [{ kind: node.kind, path: node.path }] : []),
      book: node.book ?? 1,
      index: list.length,
      degree: 0,
    });
  }

  const joined = new Set();
  const ties = [];
  for (const edge of edges) {
    const a = indexOf.get(edge.from),
      b = indexOf.get(edge.to);
    if (a === undefined || b === undefined || a === b) continue;
    const pair = a < b ? a + ':' + b : b + ':' + a;
    if (joined.has(pair)) continue;
    joined.add(pair);
    ties.push({
      from: a,
      to: b,
      kind: edge.kind ?? '',
      label: edge.label ?? '',
      book: Math.max(edge.book ?? 1, list[a].book, list[b].book),
      weight: edgeWeights[edge.kind] ?? 1,
    });
    list[a].degree++;
    list[b].degree++;
  }

  const around = list.map(() => []);
  ties.forEach((tie, e) => {
    around[tie.from].push(e);
    around[tie.to].push(e);
  });

  const words = list.map(node => ({
    title: searchWords(node.label),
    rest: searchWords(`${kindNames[node.kind] ?? node.kind} ${node.text}`),
  }));

  return new KnowledgeGraph(list, ties, indexOf, around, words);
}

/** A built knowledge graph (`createKnowledgeGraph`). */
class KnowledgeGraph {
  constructor(nodes, edges, indexOf, around, words) {
    /** @type {Array<Required<KnowledgeNode> & { index: number, degree: number }>} The nodes, each with its index and number of ties. */
    this.nodes = nodes;
    /** @type {Array<{ from: number, to: number, kind: string, label: string, book: number, weight: number }>} The edges, by node index. */
    this.edges = edges;
    this.indexOf = indexOf;
    this.around = around;
    this.words = words;
  }

  /**
   * What is shown: the nodes up to `book` whose kind is on, and the edges between shown nodes up to `book`.
   *
   * @param {{ book?: number, kindsOff?: Iterable<string> }} [options] `book`: the furthest part of the tale shown (all when left
   *   out); `kindsOff`: kinds hidden.
   * @returns {{ nodes: Uint8Array, edges: Uint8Array }} 1 for each node and edge shown.
   */
  shown({ book = Infinity, kindsOff = [] } = {}) {
    const off = new Set(kindsOff);
    const nodes = new Uint8Array(this.nodes.length);
    this.nodes.forEach((node, i) => {
      nodes[i] = node.book <= book && !off.has(node.kind) ? 1 : 0;
    });
    const edges = new Uint8Array(this.edges.length);
    this.edges.forEach((edge, e) => {
      edges[e] = nodes[edge.from] && nodes[edge.to] && edge.book <= book ? 1 : 0;
    });
    return { nodes, edges };
  }

  /**
   * The nodes a query finds, best first (ties: the more connected first).
   *
   * @param {string} query What the visitor typed; each word may be misspelt a little, or half typed.
   * @param {{ nodes?: Uint8Array, limit?: number }} [options] `nodes`: only these (from `shown`); `limit`: at most this many.
   * @returns {Array<{ node: object, score: number }>}
   */
  find(query, { nodes = null, limit = 8 } = {}) {
    const asked = searchWords(query);
    if (!asked.length) return [];
    const found = [];
    for (let i = 0; i < this.nodes.length; i++) {
      if (nodes && !nodes[i]) continue;
      const score = fuzzyScore(asked, this.words[i].title, this.words[i].rest);
      if (score > 0) found.push({ node: this.nodes[i], score });
    }
    found.sort((p, q) => q.score - p.score || q.node.degree - p.node.degree || p.node.label.localeCompare(q.node.label));
    return found.slice(0, limit);
  }

  /**
   * A node's neighbours, grouped by kind in the order `kindOrder` gives (others after), each group by name.
   *
   * @param {number} index The node.
   * @param {{ shown?: { nodes: Uint8Array, edges: Uint8Array }, kindOrder?: string[] }} [options] `shown`: only what is shown.
   * @returns {Array<{ kind: string, items: Array<{ node: object, edge: object }> }>}
   */
  neighbours(index, { shown = null, kindOrder = [] } = {}) {
    const groups = new Map();
    for (const e of this.around[index] ?? []) {
      if (shown && !shown.edges[e]) continue;
      const edge = this.edges[e];
      const other = this.nodes[edge.from === index ? edge.to : edge.from];
      if (!groups.has(other.kind)) groups.set(other.kind, []);
      groups.get(other.kind).push({ node: other, edge });
    }
    const rank = kind => {
      const at = kindOrder.indexOf(kind);
      return at < 0 ? kindOrder.length : at;
    };
    return [...groups]
      .sort(([p], [q]) => rank(p) - rank(q) || p.localeCompare(q))
      .map(([kind, items]) => ({ kind, items: items.sort((p, q) => p.node.label.localeCompare(q.node.label)) }));
  }

  /**
   * The shown part as the layout's input (`layOutGraph`): nodes renumbered from 0 in the order they stand.
   *
   * @param {{ nodes: Uint8Array, edges: Uint8Array }} shown From `shown`.
   * @param {(node: object) => number} [radius] Each node's drawn radius, kept clear in the layout's last steps.
   * @returns {{ members: Uint32Array, count: number, from: Uint32Array, to: Uint32Array, weight: Float32Array, size: Float32Array }}
   *   `members[i]`: the graph's index of the layout's node `i`.
   */
  layoutInput(shown, radius = () => 1) {
    const place = new Int32Array(this.nodes.length).fill(-1);
    const members = [];
    for (let i = 0; i < this.nodes.length; i++) {
      if (!shown.nodes[i]) continue;
      place[i] = members.length;
      members.push(i);
    }
    const from = [],
      to = [],
      weight = [];
    this.edges.forEach((edge, e) => {
      if (!shown.edges[e]) return;
      from.push(place[edge.from]);
      to.push(place[edge.to]);
      weight.push(edge.weight);
    });
    return {
      members: Uint32Array.from(members),
      count: members.length,
      from: Uint32Array.from(from),
      to: Uint32Array.from(to),
      weight: Float32Array.from(weight),
      size: Float32Array.from(members, i => radius(this.nodes[i])),
    };
  }
}

/**
 * A node's drawn radius from how many ties it has: a lone node is `least`, a hub of `most` ties or more is `largest`, by the
 * square root between, so a node's area grows with its ties.
 *
 * @param {number} degree Its number of ties.
 * @param {{ least?: number, largest?: number, most?: number }} [options]
 * @returns {number}
 */
export function nodeRadius(degree, { least = 2.5, largest = 14, most = 120 } = {}) {
  const share = Math.sqrt(Math.min(degree, most) / most);
  return least + (largest - least) * share;
}

export { KnowledgeGraph };

/**
 * Joins namesakes: nodes whose names are the same once written plainly (case, accents, punctuation and a leading "the" set
 * aside) become one, as a world often writes of one thing on two pages (a person and the god they are, an army and the word
 * for it). The joined node keeps the kind, id and text of the one whose kind comes first in `prefer` (else the one with the
 * most ties; the first given, on a draw), the earliest `book` of any, and every page of all of them in `pages`; their edges
 * are moved onto it (`createKnowledgeGraph` then drops the repeats and the ties of one to another).
 *
 * @param {{ nodes: KnowledgeNode[], edges: KnowledgeEdge[] }} graph The plain lists, unchanged.
 * @param {{ apart?: Iterable<string>, prefer?: string[] }} [options] `apart`: names (as written, any case) of different
 *   things that truly share a name, left apart; `prefer`: kinds from the one a joined node most wants to be (the more telling:
 *   a god over the person, a place over the scene named for it); kinds not named come after them.
 * @returns {{ nodes: KnowledgeNode[], edges: KnowledgeEdge[] }} New lists.
 */
export function joinNamesakes({ nodes, edges }, { apart = [], prefer = [] } = {}) {
  const plain = label =>
    String(label)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/^the /, '');
  const kept = new Set([...apart].map(plain));
  const ties = new Map();
  for (const edge of edges) for (const id of [edge.from, edge.to]) ties.set(id, (ties.get(id) ?? 0) + 1);
  const byName = new Map();
  for (const node of nodes) {
    const name = plain(node.label ?? node.id);
    if (!name || kept.has(name)) continue;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(node);
  }
  const into = new Map(); // a joined node's id -> the id it joined
  const joined = new Map(); // the keeper's id -> the node made
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const rank = node => {
      const at = prefer.indexOf(node.kind);
      return at < 0 ? prefer.length : at;
    };
    const better = (node, best) =>
      rank(node) < rank(best) || (rank(node) === rank(best) && (ties.get(node.id) ?? 0) > (ties.get(best.id) ?? 0));
    const keeper = group.reduce((best, node) => (better(node, best) ? node : best));
    const pages = [keeper, ...group.filter(node => node !== keeper)]
      .flatMap(node => node.pages ?? (node.path ? [{ kind: node.kind, path: node.path }] : []))
      .filter((page, i, all) => all.findIndex(other => other.path === page.path) === i);
    joined.set(keeper.id, { ...keeper, book: Math.min(...group.map(node => node.book ?? 1)), pages });
    for (const node of group) if (node !== keeper) into.set(node.id, keeper.id);
  }
  return {
    nodes: nodes.filter(node => !into.has(node.id)).map(node => joined.get(node.id) ?? node),
    edges: edges.map(edge =>
      into.has(edge.from) || into.has(edge.to)
        ? { ...edge, from: into.get(edge.from) ?? edge.from, to: into.get(edge.to) ?? edge.to }
        : edge,
    ),
  };
}
