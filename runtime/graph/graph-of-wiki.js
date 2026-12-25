/**
 * A wiki's articles as a graph: each article a node, each link in its text a link, so that a world which has written a wiki has its graph
 * without writing it down again.
 *
 * ```js
 * import { graphOfWiki } from 'roamwright/runtime/graph/graph-of-wiki.js';
 * import { createGraphPage } from 'roamwright/runtime/graph/graph-page.js';
 * import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
 *
 * const catalog = createWikiCatalog({
 *   kinds: [{ id: 'street', name: 'Street', plural: 'Streets' }, { id: 'shop', name: 'Shop', plural: 'Shops' }],
 *   articles: [
 *     { name: 'Mill Lane', kind: 'street', lede: 'Runs down to the river.', text: 'It ends at the [[Corner Bakery]].' },
 *     { name: 'Corner Bakery', kind: 'shop', lede: 'Bread since 1931.' },
 *   ],
 * });
 * createGraphPage({ root: document.body, ...graphOfWiki(catalog) });
 * ```
 *
 * @module
 * @level page
 * @need a graph of what is already written in a wiki
 */

import { kindsOfWiki, nodesOfWiki } from '../wiki/wiki-figure.js';

/**
 * Reads a wiki as a graph's plain data. The texts must be loaded: `await catalog.load()` first, for a wiki that fetches them.
 *
 * @param {import('../wiki/wiki-catalog.js').WikiCatalog} catalog The wiki's articles.
 * @param {object} [options]
 * @param {{ from: string, says: string, to: string, source?: string }[]} [options.sentences=[]] What one is to another, in words: the rows a
 *   wiki shows, whose ends are ids or names. They come before the links of the texts, so that their words are the ones shown.
 * @param {(article: object) => number | undefined} [options.since] The step of the tale an article first shows at.
 * @returns {{ kinds: import('./graph-data.js').GraphKind[], nodes: import('./graph-data.js').GraphNode[], links: import('./graph-data.js').GraphLink[] }}
 */
export function graphOfWiki(catalog, { sentences = [], since = () => undefined } = {}) {
  const { articles } = catalog;
  return {
    kinds: kindsOfWiki(catalog),
    nodes: nodesOfWiki(catalog).map((node, i) => ({ ...node, since: since(articles[i]) })),
    links: [
      ...sentences.map(row => ({ ...row, from: catalog.of(row.from)?.path, to: catalog.of(row.to)?.path })),
      ...articles.flatMap(article => catalog.links(article).map(({ path }) => ({ from: article.path, to: path }))),
    ],
  };
}
