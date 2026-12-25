/**
 * A drawing as a part of a wiki: living in the world's page, and as text in a page a build writes. It takes the names, the addresses and the
 * faces from the wiki's own articles, so that a world writes only the links: `...treeFigure({ links })` in a list of a tab, or in a row under
 * an article. The engine's own are made with it (`treeFigure`, `timelineFigure`, `tiesFigure`, `journeyFigure`, `chartFigure`).
 *
 * ```js
 * import { createWiki } from 'roamwright/runtime/wiki/wiki.js';
 * import { figureOf } from 'roamwright/runtime/wiki/wiki-figure.js';
 *
 * const namesFigure = figureOf({ html: ({ nodes }) => `<p>${nodes.map(({ name }) => name).join(' · ')}</p>` }); // a drawing of one's own
 *
 * createWiki({
 *   kinds: [{ id: 'shop', name: 'Shop', plural: 'Shops', lists: [{ id: 'row', name: 'In a row', ...namesFigure() }] }],
 *   articles: [{ name: 'Mill', kind: 'shop' }, { name: 'Corner Bakery', kind: 'shop' }],
 * }).open();
 * ```
 *
 * @module
 * @level page
 * @need a drawing of my own in a wiki, in an article or as a page of a tab
 */

import { plainArticleSections } from '../pages/articles.js';
import { DRAWING_STYLE } from '../pages/page-drawing-markup.js';

/**
 * @typedef {object} WikiFigure What a list of a tab, or a row under an article, takes to show a drawing.
 * @property {(part: import('./wiki-markup.js').WikiParts, catalog: import('./wiki-catalog.js').WikiCatalog) => string} draw It as text.
 * @property {(root: HTMLElement, part: import('./wiki-markup.js').WikiParts, catalog: import('./wiki-catalog.js').WikiCatalog, host?: object) => ({ destroy?: () => void } | void)} [mount]
 *   Puts the living one in an element of the window `host`.
 * @property {{ id: string, css: string }[]} [styles] Its stylesheets.
 */

/**
 * Makes a drawing a part of a wiki.
 *
 * @param {object} drawing
 * @param {(options: object) => string} drawing.html It as text, from its options.
 * @param {(options: object) => { destroy?: () => void }} [drawing.create] The living one, from the same options and `root`.
 * @param {{ id: string, css: string }} [drawing.style] Its stylesheet.
 * @returns {(options?: object | ((catalog: import('./wiki-catalog.js').WikiCatalog) => object)) => WikiFigure} Takes the drawing's options, or
 *   what makes them of the wiki's articles once it is drawn.
 */
export const figureOf =
  ({ html, create, style }) =>
  (options = {}) => ({
    draw: (part, catalog) => html(withArticles(options, part, catalog)),
    ...(create && { mount: (root, part, catalog, host) => create({ root, host, ...withArticles(options, part, catalog) }) }),
    styles: [DRAWING_STYLE, ...(style ? [style] : [])],
  });

/**
 * A drawing whose code is fetched when an article first shows it, so that the wiki opens without it: a map, a long chart.
 *
 * ```js
 * rows: article => [{ name: 'Where it is', ...fetchedFigure(() => import('./article-map.js').then(({ articleMap }) => articleMap(article))) }];
 * ```
 *
 * @param {() => Promise<WikiFigure>} fetch Brings the drawing. It is asked each time one is shown; one shut meanwhile is not drawn.
 * @returns {WikiFigure} It lives in the world's page alone: a page that a build writes has no code to fetch, and leaves it out.
 */
export const fetchedFigure = fetch => ({
  mount(root, part, catalog, host = globalThis) {
    let drawing = null,
      isShut = false;
    fetch()
      .then(figure => {
        if (!isShut) drawing = figure.mount(root, part, catalog, host);
      })
      .catch(error => host.console?.error(error)); // the article reads without it
    return {
      destroy() {
        isShut = true;
        drawing?.destroy?.();
      },
    };
  },
});

// The options, with what the wiki knows where they say nothing
function withArticles(given, part, catalog) {
  const options = typeof given === 'function' ? given(catalog) : given,
    idOf = end => (options.nodes ? end : (catalog.of(end)?.path ?? end)),
    articleOf = node => catalog.find(node.path ?? '');
  return {
    kinds: kindsOfWiki(catalog),
    nodes: nodesOfWiki(catalog, options.links && endsOf(options.links, catalog)),
    reach: node => (node.path ? part.reach(articleOf(node) ?? node) : ''),
    face: node => (articleOf(node) ? part.face(articleOf(node), { small: true }) : ''),
    ...options,
    ...(options.chosen && { chosen: idOf(options.chosen) }),
    ...(options.links && { links: options.links.map(link => ({ ...link, from: idOf(link.from), to: idOf(link.to) })) }),
  };
}

// Only those that are linked: a wiki may have thousands
const endsOf = (links, catalog) => [...new Set(links.flatMap(({ from, to }) => [catalog.of(from), catalog.of(to)]))].filter(Boolean);

/**
 * A wiki's kinds, as a graph and every other drawing takes them.
 *
 * @param {import('./wiki-catalog.js').WikiCatalog} catalog The wiki's articles.
 * @returns {import('../graph/graph-data.js').GraphKind[]}
 */
export const kindsOfWiki = catalog => catalog.kinds.map(({ id, name, plural, color }) => ({ id, name, plural, color }));

/**
 * A wiki's articles as nodes, each under its address: a graph's, a tree's, a timeline's. When a thing was (`at`, `until`), how much it is
 * (`value`) and where it lies (`place`) come with it, where its article says so.
 *
 * @param {import('./wiki-catalog.js').WikiCatalog} catalog The wiki's articles.
 * @param {import('./wiki-catalog.js').WikiArticle[]} [articles] Those that are wanted (all when left out).
 * @returns {import('../graph/graph-data.js').GraphNode[]}
 */
export const nodesOfWiki = (catalog, articles = catalog.articles) =>
  articles.map(article => ({
    id: article.path,
    kind: article.kind,
    name: article.name,
    text: plainArticleSections({ lede: article.lede, sections: [] })[0]?.paras.join(' ') ?? '',
    path: article.path,
    ...Object.fromEntries(['at', 'until', 'value', 'place'].filter(key => article[key] !== undefined).map(key => [key, article[key]])),
  }));
