/**
 * Writes a wiki as files, a folder with an index.html for each article and list, and refuses one with a dead link. With an `origin` it writes
 * the sitemap too, and refuses two pages of one title.
 *
 *   node node_modules/roamwright/scripts/wiki-pages.mjs <wiki module> <folder> [--check]
 *
 * The module exports `wiki`: what `createWikiCatalog` and `wikiPages` take (`kinds`, `articles`, `load`, `site`, `base`, `origin`, `theme`, …), the same
 * object the world gives to `createWiki`. `--check` only looks for what is wrong, and writes nothing.
 * @module
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createWikiCatalog } from '../runtime/wiki/wiki-catalog.js';
import { wikiPages } from '../runtime/wiki/wiki-pages.js';
import { PAGE_DATES, assertPagesFound, datePages, fetchPageDates, pageMark, sitemapText } from './sitemap.mjs';

/**
 * Makes the pages of a wiki and writes them.
 *
 * @param {object} wiki What the module exports. For the sitemap: `origin`, and `datesFrom`, the live site's address, which is asked on which day
 *   each page last changed (without it all say today).
 * @param {string | null} folder Where to; null to check alone.
 * @returns {Promise<{ problems: { article: string, problem: string }[], count: number }>} What is wrong, and how many pages were written.
 */
export async function writeWikiPages(wiki, folder) {
  const catalog = createWikiCatalog(wiki);
  await catalog.load();
  const problems = catalog.check();
  if (problems.length || !folder) return { problems, count: 0 };
  const pages = wikiPages({ ...wiki, catalog });
  for (const { path, html } of pages) {
    mkdirSync(join(folder, path), { recursive: true });
    writeFileSync(join(folder, path, 'index.html'), html);
  }
  if (wiki.origin) await writeSitemap(wiki, folder, pages);
  return { problems, count: pages.length };
}

// Which pages there are, each at its one address with the day it last changed.
async function writeSitemap({ origin, base = '/', datesFrom }, folder, pages) {
  const found = pages.filter(({ path, canonical }) => path === canonical),
    marked = found.map(({ path, title, html }) => ({ path, mark: pageMark([title, html.slice(html.indexOf('<main>'))]) })),
    dates = datePages(marked, datesFrom ? await fetchPageDates(datesFrom) : {}, new Date().toISOString().slice(0, 10));
  writeFileSync(join(folder, PAGE_DATES), JSON.stringify(dates));
  writeFileSync(
    join(folder, 'sitemap.xml'),
    sitemapText(found.map(({ path }) => ({ url: `${origin}${base}${path}/`, day: dates[path][1] }))),
  );
  const own = new Set(pages.map(({ path }) => `${path}/index.html`));
  assertPagesFound(folder, file => own.has(file));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const isCheck = process.argv.includes('--check'),
    [from, folder] = process.argv.slice(2).filter(word => !word.startsWith('--'));
  if (!from || (!folder && !isCheck)) {
    console.error('usage: node wiki-pages.mjs <wiki module> <folder> [--check]');
    process.exit(2);
  }
  const { wiki } = await import(pathToFileURL(resolve(from)).href);
  const { problems, count } = await writeWikiPages(wiki, isCheck ? null : folder);
  for (const { article, problem } of problems) console.error(`${article}: ${problem}`);
  if (problems.length) process.exitCode = 1;
  else console.log(isCheck ? 'the wiki is whole' : `${count} pages in ${folder}`);
}
