// A published site's list of pages: the day each page last changed, kept from one publish to the next, the sitemap that says so,
// and the check that every page of the site can be found and says what it is.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { escapeHtml } from '../runtime/pages/html-text.js';
import { walkFiles } from './module-graph.mjs';

/** The file beside the sitemap that keeps each page's mark and day for the next publish. */
export const PAGE_DATES = 'page-dates.json';

/**
 * A short mark of what a page tells: the same for the same words.
 *
 * @param {unknown} words Anything JSON can hold.
 * @returns {string}
 */
export const pageMark = words => createHash('sha1').update(JSON.stringify(words)).digest('hex').slice(0, 8);

/**
 * The day each page last changed: today for a page that is new or tells something else than at the last publish.
 *
 * @param {Array<{ path: string, mark: string }>} pages
 * @param {Record<string, [mark: string, day: string]>} previous What the last publish kept (`fetchPageDates`).
 * @param {string} today `YYYY-MM-DD`.
 * @returns {Record<string, [mark: string, day: string]>} To write as `PAGE_DATES`.
 */
export const datePages = (pages, previous, today) =>
  Object.fromEntries(pages.map(({ path, mark }) => [path, [mark, previous[path]?.[0] === mark ? previous[path][1] : today]]));

/**
 * The marks and days a live site keeps; none where it has kept none yet.
 *
 * @param {string} site The live site's address.
 * @param {typeof fetch} [get=fetch]
 * @returns {Promise<Record<string, [mark: string, day: string]>>}
 */
export async function fetchPageDates(site, get = fetch) {
  const address = new URL(PAGE_DATES, site.endsWith('/') ? site : site + '/');
  const answer = await get(address, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (answer.status === 404) return {};
  // without them every page would be told as changed today
  if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
  return answer.json();
}

/**
 * @param {Array<{ url: string, day: string }>} pages The pages to be found, each at its one address.
 * @returns {string} The sitemap's XML.
 */
export const sitemapText = pages =>
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  pages.map(({ url, day }) => `<url><loc>${escapeHtml(url)}</loc><lastmod>${day}</lastmod></url>`).join('') +
  '</urlset>\n';

/**
 * What is wrong with a published site's pages: one without a title, a description, a heading or its one address, a title two pages
 * share, a page the sitemap leaves out, and an address in the sitemap with no page.
 *
 * @param {string} folder The site's folder, with its `sitemap.xml`.
 * @param {(file: string) => boolean} [isPage] Whether an HTML file, by its path in the folder, is one of the site's pages.
 * @returns {string[]} The faults, in words.
 */
export function pageFaults(folder, isPage = () => true) {
  const faults = [];
  const listed = new Set([...readFileSync(join(folder, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  const found = new Set(),
    aliases = [],
    titles = new Map();
  for (const full of walkFiles(folder)) {
    const file = relative(folder, full).split('\\').join('/');
    if (!file.endsWith('.html') || !isPage(file)) continue;
    const html = readFileSync(full, 'utf8'),
      only = (what, pattern) => {
        const all = [...html.matchAll(pattern)];
        if (all.length !== 1 || !all[0][1].trim()) faults.push(`${file}: ${all.length > 1 ? `${all.length} times a` : 'no'} ${what}`);
        return all[0]?.[1];
      };
    const url = only('canonical address', /<link rel="canonical" href="([^"]*)"/g);
    if (/<meta http-equiv="refresh"/.test(html)) {
      aliases.push([file, url]);
      continue;
    }
    const title = only('title', /<title>([^<]*)<\/title>/g);
    only('description', /<meta name="description" content="([^"]*)"/g);
    if (!/<h1[\s>]/.test(html)) faults.push(`${file}: no heading`);
    const address = file.replace(/(^|\/)index\.html$/, '$1');
    if (/<meta name="robots" content="noindex/.test(html)) {
      if (listed.has(url)) faults.push(`${file}: kept out of search engines, yet in the sitemap`);
    } else if (!url?.endsWith('/' + address)) aliases.push([file, url]);
    else {
      found.add(url);
      if (!listed.has(url)) faults.push(`${file}: missing from the sitemap`);
      if (titles.has(title)) faults.push(`${file}: the title of ${titles.get(title)} ("${title}")`);
      titles.set(title, file);
    }
  }
  for (const [file, url] of aliases) if (!found.has(url)) faults.push(`${file}: names ${url}, which is no page of the site`);
  for (const url of listed) if (!found.has(url)) faults.push(`sitemap.xml: ${url} is no page of the site`);
  return faults;
}

/**
 * Stops a build whose pages cannot all be found (`pageFaults`).
 *
 * @param {string} folder
 * @param {(file: string) => boolean} [isPage]
 */
export function assertPagesFound(folder, isPage) {
  if (!existsSync(join(folder, 'sitemap.xml'))) throw new Error(`${folder}: no sitemap.xml`);
  const faults = pageFaults(folder, isPage);
  if (faults.length) throw new Error(`${faults.length} fault(s) in the pages of ${folder}:\n  ${faults.slice(0, 12).join('\n  ')}`);
}
