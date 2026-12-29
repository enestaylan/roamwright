// A published site's list of pages: the day each page last changed, kept from one publish to the next, the sitemap that says so,
// and the check that every page of the site can be found and says what it is.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { escapeHtml } from '../runtime/pages/html-text.js';
import { DESCRIPTION_LETTERS } from '../runtime/pages/page-head.js';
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

// Letters as they are read, not as they are written in HTML.
const lettersOf = text => text.replace(/&#?\w+;/g, '.').length;
// A page by what its links call it: a folder's own page goes by the folder.
const nameOf = file => file.replace(/(^|\/)index\.html$/, '$1');

const LINKS = /<a\s[^>]*?href="([^"#?]+)[^"]*"/g;
// The file of the site a link of a page leads to, by its path in the site's folder; nothing when it leads out of the site.
function linkedFile(href, address, file) {
  if (!URL.canParse(href, address + file)) return undefined;
  const site = new URL(address),
    { origin, pathname } = new URL(href, address + file);
  return origin === site.origin && pathname.startsWith(site.pathname)
    ? nameOf(decodeURIComponent(pathname.slice(site.pathname.length)))
    : undefined;
}
const pageLinks = (html, address, file) =>
  new Set([...html.matchAll(LINKS)].map(([, href]) => linkedFile(href, address, file)).filter(link => link !== undefined));

/**
 * The links of a folder of pages that lead to a file which is not in it, before it is a site: a reference TypeDoc has just written.
 *
 * @param {string} folder
 * @returns {string[]} "<page>: a link leads to <file>, which is not there", a line for each such file, by the first page that leads there.
 */
export function deadLinks(folder) {
  const seen = new Set(), // the links as they are written, by the folder of their page: most stand on thousands of pages
    led = new Set(),
    dead = [];
  for (const full of walkFiles(folder)) {
    const file = relative(folder, full).split('\\').join('/');
    if (!file.endsWith('.html')) continue;
    for (const [, href] of readFileSync(full, 'utf8').matchAll(LINKS)) {
      const written = `${dirname(file)} ${href}`;
      if (seen.has(written)) continue;
      seen.add(written);
      const link = linkedFile(href, 'https://site.invalid/', file);
      if (link === undefined || led.has(link)) continue;
      led.add(link);
      if (!existsSync(join(folder, link))) dead.push(`${file}: a link leads to ${link}, which is not there`);
    }
  }
  return dead;
}

/**
 * What is wrong with a published site's pages: one without a title, a description, its one heading or its one address; a title or a
 * description that two pages share, or a description longer than a search result shows; a page the sitemap leaves out, and an address in the
 * sitemap with no page. With its `address` also: a link to a page of the site that is not there, and a page that no other leads to.
 *
 * @param {string} folder The site's folder, with its `sitemap.xml`.
 * @param {(file: string) => boolean} [isPage] Whether an HTML file, by its path in the folder, is one of the site's pages.
 * @param {{ address?: string }} [options] `address`: where the folder is published, ending in `/`; without it no link is looked at.
 * @returns {string[]} The faults, in words.
 */
export function pageFaults(folder, isPage = () => true, { address = '' } = {}) {
  const faults = [],
    ledTo = new Set(),
    own = new Map();
  const listed = new Set([...readFileSync(join(folder, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  const found = new Set(),
    shown = new Set(),
    aliases = [],
    titles = new Map(),
    descriptions = new Map();
  const once = (seen, words, what, file) => {
    if (seen.has(words)) faults.push(`${file}: the ${what} of ${seen.get(words)} ("${words}")`);
    seen.set(words, file);
  };
  for (const full of walkFiles(folder)) {
    const file = relative(folder, full).split('\\').join('/');
    if (!file.endsWith('.html') || !isPage(file)) continue;
    const html = readFileSync(full, 'utf8'),
      only = (what, pattern) => {
        const all = [...html.matchAll(pattern)];
        if (all.length !== 1 || !all[0][1].trim()) faults.push(`${file}: ${all.length > 1 ? `${all.length} times a` : 'no'} ${what}`);
        return all[0]?.[1];
      };
    if (address) for (const link of pageLinks(html, address, file)) if (link !== nameOf(file)) ledTo.add(link);
    const url = only('canonical address', /<link rel="canonical" href="([^"]*)"/g);
    if (address && url && URL.canParse(url) && new URL(url).origin !== new URL(address).origin) {
      shown.add(address + nameOf(file)); // it is found at another site, and only shown here
      continue;
    }
    if (/<meta http-equiv="refresh"/.test(html)) {
      aliases.push([file, url]);
      continue;
    }
    const title = only('title', /<title>([^<]*)<\/title>/g);
    const description = only('description', /<meta name="description" content="([^"]*)"/g);
    const headings = html.match(/<h1[\s>]/g)?.length ?? 0;
    if (headings !== 1) faults.push(`${file}: ${headings ? `${headings} headings of the first rank` : 'no heading'}`);
    if (/<meta name="robots" content="noindex/.test(html)) {
      if (listed.has(url)) faults.push(`${file}: kept out of search engines, yet in the sitemap`);
    } else if (!url?.endsWith('/' + nameOf(file))) aliases.push([file, url]);
    else {
      found.add(url);
      if (!listed.has(url)) faults.push(`${file}: missing from the sitemap`);
      if (file !== 'index.html') own.set(nameOf(file), file);
      once(titles, title, 'title', file);
      once(descriptions, description, 'description', file);
      if (description && lettersOf(description) > DESCRIPTION_LETTERS)
        faults.push(`${file}: a description of ${lettersOf(description)} letters`);
    }
  }
  for (const [file, url] of aliases)
    if (!found.has(url) && !shown.has(url)) faults.push(`${file}: names ${url}, which is no page of the site`);
  if (address) {
    for (const link of ledTo) if (!existsSync(join(folder, link))) faults.push(`a link leads to ${address}${link}, which is not there`);
    for (const [name, file] of own) if (!ledTo.has(name)) faults.push(`${file}: no other page leads to it`);
  }
  for (const url of listed) if (!found.has(url)) faults.push(`sitemap.xml: ${url} is no page of the site`);
  return faults;
}

/**
 * Stops a build whose pages cannot all be found (`pageFaults`).
 *
 * @param {string} folder
 * @param {(file: string) => boolean} [isPage]
 * @param {{ address?: string }} [options] As `pageFaults` takes them.
 */
export function assertPagesFound(folder, isPage, options) {
  if (!existsSync(join(folder, 'sitemap.xml'))) throw new Error(`${folder}: no sitemap.xml`);
  const faults = pageFaults(folder, isPage, options);
  if (faults.length) throw new Error(`${faults.length} fault(s) in the pages of ${folder}:\n  ${faults.slice(0, 12).join('\n  ')}`);
}
