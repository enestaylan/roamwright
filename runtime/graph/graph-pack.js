/**
 * A graph as a build writes it out and a page reads it: thousands of nodes, each with the place the build laid it out at (`layoutInput` and
 * `layOutGraph`), and tens of thousands of links, whose few kinds, words and sources are named once each and pointed at by number. Plain
 * data, for a module of its own that is fetched when the graph first opens. What the page shows of the kinds (names, colours) is not in it.
 *
 * ```js
 * import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
 * import { packGraph, unpackGraph } from 'roamwright/runtime/graph/graph-pack.js';
 *
 * const graph = createGraph({ nodes: [{ id: 'a' }, { id: 'b' }], links: [{ from: 'a', says: 'knows', to: 'b' }] });
 * const written = JSON.stringify(packGraph(graph, { x: [0, 90], y: [0, 40] }));
 * const { places, ...read } = unpackGraph(JSON.parse(written));
 * createGraph(read).links.length; // 1, and `places` is what a view takes
 * ```
 *
 * @module
 * @level page
 * @need a large graph that opens at once, laid out by the build
 */

// An index for each distinct word, in the order met.
function wordList() {
  const at = new Map();
  return { words: at, of: word => at.get(word) ?? (at.set(word, at.size), at.size - 1) };
}

// A node as its world gave it: without what the graph worked out and what it fills in where nothing is given
function plainNode({ index: _index, degree: _degree, text, path, pages, since, ...node }) {
  if (text) node.text = text;
  if (path) node.path = path;
  if (since !== 1) node.since = since;
  if (pages.length > (path ? 1 : 0) || pages[0]?.name) node.pages = pages;
  return node;
}

/**
 * Writes a graph as plain columns.
 *
 * @param {import('./graph-data.js').Graph} graph The whole graph.
 * @param {object} laid What the graph does not hold itself.
 * @param {Record<string, number>} [laid.linkWeights={}] As `createGraph` was given them.
 * @param {ArrayLike<number>} laid.x Where each node stands across, in the layout's units; whole numbers write shorter.
 * @param {ArrayLike<number>} laid.y Where each stands down.
 * @returns {object} What {@link unpackGraph} reads, fit for JSON.
 */
export function packGraph(graph, { linkWeights = {}, x, y }) {
  const list = wordList(),
    column = read => graph.links.map(read);
  return {
    nodes: graph.nodes.map(plainNode),
    from: column(link => link.from),
    to: column(link => link.to),
    kind: column(link => list.of(link.kind)),
    says: column(link => list.of(link.says)),
    source: column(link => list.of(link.source)),
    since: column(link => link.since),
    words: [...list.words.keys()],
    linkWeights,
    x: Array.from(x),
    y: Array.from(y),
  };
}

/**
 * Reads back what {@link packGraph} wrote.
 *
 * @param {object} packed From `packGraph`: the `nodes`; for each link where it goes `from` and `to`, its `kind`, what it `says`, its `source`
 *   (each a number in `words`) and its `since`; `linkWeights`; and where each node stands, `x` and `y`.
 * @returns {{ nodes: object[], links: object[], linkWeights: Record<string, number>, places: { x: Float32Array, y: Float32Array } }} What
 *   `createGraph` takes, and the nodes' places, as a view or a page takes them.
 */
export function unpackGraph(packed) {
  const { nodes, from, to, kind, says, source, since, words, linkWeights, x, y } = packed;
  return {
    nodes,
    links: from.map((node, link) => ({
      from: nodes[node].id,
      to: nodes[to[link]].id,
      kind: words[kind[link]],
      says: words[says[link]],
      source: words[source[link]],
      since: since[link],
    })),
    linkWeights,
    places: { x: Float32Array.from(x), y: Float32Array.from(y) },
  };
}
