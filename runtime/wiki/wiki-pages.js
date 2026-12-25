/**
 * A wiki as plain pages, one for each article and list: for search engines, and for whoever has no WebGL or no script. The same parts draw
 * them as in the world, so an article reads the same in both.
 *
 * ```js
 * import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
 * import { wikiPages } from 'roamwright/runtime/wiki/wiki-pages.js';
 *
 * const catalog = createWikiCatalog({ kinds: [{ id: 'shop', name: 'Shop' }], articles: [{ name: 'Corner Bakery', kind: 'shop', lede: 'Bread.' }] });
 * wikiPages({ catalog, site: 'Millbrook', base: '/town/' }).map(({ path }) => path); // ['wiki', 'wiki/shop/corner-bakery']
 * ```
 *
 * `node node_modules/roamwright/scripts/wiki-pages.mjs` writes them as files.
 *
 * @module
 * @level page
 * @need a plain page for each article, for search engines and without WebGL
 */

import { plainArticleParagraph } from '../pages/articles.js';
import { escapeHtml } from '../pages/html-text.js';
import { breadcrumbs, describePage, pageHead } from '../pages/page-head.js';
import { PAGE_THEME } from '../pages/page-theme.js';
import { factsOf } from './wiki-catalog.js';
import { groupsByTab, listPath, listsOf, tabsOf } from './wiki-lists.js';
import { createWikiParts } from './wiki-markup.js';
import { WIKI_CSS } from './wiki-style.js';
import { WIKI_WORDS } from './wiki-words.js';

const wordsOf = sections => sections.flatMap(({ title, paras }) => [title, ...paras].filter(Boolean)).join(' ');

/**
 * Makes the pages.
 *
 * Each says what it is to a search engine: a title that no other has, a description, and one address. Articles that tell the very same
 * name the first of them as the one to be found.
 *
 * @param {object} options What `createWikiParts` takes (`catalog`, `parts`, `rows`, `show`, …), and:
 * @param {string} options.site What the site is called.
 * @param {string} [options.base='/'] Its path, ending in `/`.
 * @param {string} [options.origin=''] Its origin (`https://…`): a page's one address is whole, so without it a page tells none.
 * @param {(page: { path: string, name: string, kind: import('./wiki-catalog.js').WikiKind, isList: boolean }) => string} [options.titleOf] A
 *   page's title. By itself it is `<name> · <site>`, with the kind between them where two pages have one name.
 * @param {{ url: string, width: number, height: number, alt: string } | null} [options.image=null] The picture of a shared link's card.
 * @param {Partial<typeof PAGE_THEME>} [options.theme={}] The look.
 * @param {Partial<typeof WIKI_WORDS>} [options.words] The words.
 * @param {string} [options.language='en'] Their language's code.
 * @param {string} [options.foot=''] HTML at the foot of every page: whose the texts are, a credit.
 * @returns {{ path: string, title: string, description: string, canonical: string, html: string }[]} `path` has no slash at either end;
 *   `canonical` is the path of the page to be found, its own or that of the one it repeats; `html` is a whole document.
 */
export function wikiPages({
  catalog,
  site,
  base = '/',
  origin = '',
  titleOf,
  image = null,
  theme = {},
  words = {},
  language = 'en',
  foot = '',
  ...options
}) {
  const say = { ...WIKI_WORDS, ...words },
    href = path => `${base}${path}/`,
    styles = new Map(), // of the drawings on the page that is being made
    figure = drawing => {
      for (const { id, css } of drawing.styles ?? []) styles.set(id, css);
      return drawing.draw?.(part, catalog) ?? '';
    },
    part = createWikiParts({ ...options, parts: { figure, ...options.parts }, catalog, words, href, heading: 1 }),
    look = Object.entries({ ...PAGE_THEME, ...theme })
      .map(([name, value]) => `--rw-${name}:${value}`)
      .join(';');
  const tabs = tabsOf(catalog);
  const uses = new Map(); // how many pages have a name
  for (const name of [...tabs.map(({ plural }) => plural), ...catalog.articles.map(({ name }) => name)])
    uses.set(name, (uses.get(name) ?? 0) + 1);
  const usual = ({ name, kind, isList }) => [name, ...(uses.get(name) > 1 && !isList ? [kind.name] : []), site].join(' · ');

  function page({ path, name, tab, kind = tab, sections, canonical = path, body, isList = false }) {
    const nav = tabs
      .map(
        ({ id, plural }) =>
          `<a href="${escapeHtml(href(listPath(catalog, id)))}"${id === tab.id ? ' aria-current="page"' : ''}>${escapeHtml(plural)}</a>`,
      )
      .join('');
    const title = (titleOf ?? usual)({ path, name, kind, isList }),
      said = wordsOf(sections),
      description = describePage(sections[0]?.title ? name : (sections[0]?.paras[0] ?? name), said);
    const way = [
      { name: site, url: origin + base },
      ...(isList ? [] : [{ name: tab.plural, url: origin + href(listPath(catalog, tab.id)) }]),
      { name, url: origin + href(path) },
    ];
    const head = pageHead({
      title,
      description,
      url: origin ? origin + href(canonical) : null,
      siteName: site,
      image,
      data: origin ? [breadcrumbs(way)] : [],
    });
    const html = `<!doctype html>
<html lang="${escapeHtml(language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head}
<style>
:root{${look}}
body{margin:0;background:var(--rw-paper)}
.rw-wiki.rw-static{container-type:inline-size;height:auto}
.rw-static main{max-width:1200px;margin:0 auto;padding:12px 18px 40px}
.rw-static .rw-home{color:inherit;padding:10px 18px;display:block;text-decoration:none}
${[WIKI_CSS, ...styles.values()].map(css => css.trim()).join('\n')}
</style>
</head>
<body class="rw-wiki rw-static">
<a class="rw-home" href="${escapeHtml(base)}">${escapeHtml(site)}</a>
<nav class="rw-tabs" aria-label="${escapeHtml(say.kinds)}">${nav}</nav>
<main>${body}</main>
${foot ? `<footer class="rw-note">${foot}</footer>\n` : ''}</body>
</html>
`;
    styles.clear();
    return { path, title, description, canonical, html };
  }

  const lists = tabs.map(tab => {
    const { id, plural, intro } = tab,
      given = listsOf(catalog, id, options.lists?.[id]),
      groups = given.flatMap(({ groups = [] }) => (typeof groups === 'function' ? groups() : groups)),
      drawings = given
        .filter(({ draw }) => draw)
        .map(list => `<section class="rw-group"><h2>${escapeHtml(list.name)}</h2>${part.figure(list)}</section>`),
      ofTab = catalog.articles.filter(article => catalog.tabOf(article) === id),
      all = groups.length ? groups : groupsByTab(catalog, ofTab);
    const body = `<h1>${escapeHtml(plural)}</h1>${intro ? `<p class="rw-note">${escapeHtml(intro)}</p>` : ''}${all.map(group => part.group(group)).join('')}${drawings.join('')}`;
    const named = `${plural}: ${ofTab.map(({ name }) => name).join(', ')}.`;
    return page({
      path: listPath(catalog, id),
      name: plural,
      tab,
      sections: [{ title: null, paras: [intro, named].filter(Boolean) }],
      body,
      isList: true,
    });
  });
  const firstToTell = new Map();
  const articles = catalog.articles.map(article => {
    const { path, name } = article,
      sections = catalog.plain(article),
      facts = factsOf(article).map(([fact, value]) => [fact, plainArticleParagraph(String(value))]),
      told = sections.length ? JSON.stringify([sections, facts]) : path;
    if (!firstToTell.has(told)) firstToTell.set(told, path);
    return page({
      path,
      name,
      tab: catalog.kind(catalog.tabOf(article)),
      kind: catalog.kind(article.kind),
      sections,
      canonical: firstToTell.get(told),
      body: part.article(article),
    });
  });
  return [...lists, ...articles];
}
