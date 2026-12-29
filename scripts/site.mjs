// Static site generator for worlds built on Roamwright.
// Copies the app's parts, Three.js, and Roamwright bundles into a publish directory, each named by its content (lasting-parts.mjs),
// writes one SEO-annotated HTML page per world route, generates modulepreload tags, manifest,
// icons, service worker, sitemap.xml, robots.txt, root redirect index.html, and SPA 404.html.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { bundleInlineScripts, bundleScript } from './browser-scripts.mjs';
import { breadcrumbs, describePage, pageHead } from '../runtime/pages/page-head.js';
import { landOfPage, liftBuild, stepsOfPage } from './start-script.mjs';
import { missingParts, nameParts } from './lasting-parts.mjs';
import { pictureSize } from './picture-size.mjs';
import { assertPagesFound, datePages, PAGE_DATES, pageMark, sitemapText } from './sitemap.mjs';
import { escapeHtml } from '../runtime/pages/html-text.js';
import { PAGE_CARD_PLACE } from '../runtime/loading/title-markup.js';
import { pageCard } from '../runtime/wiki/site-pages.js';

/** The folder of a site that holds the app's parts of every build that is kept, each under the name of its content. */
export const PARTS_FOLDER = 'parts';

/**
 * Whether a page is kept out of search engines: its first path segment is one of `unlisted` (a settings or controls
 * page, with nothing to find). Such a page is left out of the sitemap and written `noindex, follow`.
 *
 * @param {string} path A page's path (`''` for the landing page).
 * @param {string[]} unlisted Top-level path segments kept out of the index.
 * @returns {boolean}
 */
export const isUnlisted = (path, unlisted) => !!path && unlisted.includes(path.split('/')[0]);

/**
 * Gives a page one top-level heading: the landing page's own heading (the `<h1>` whose class is `className`) stays an
 * `<h1>` only on the landing page; on every other page, whose card has its own `<h1>`, it is written as a `<p>` of the
 * same class, which keeps its look.
 *
 * @param {string} html The page's HTML.
 * @param {string} className The class of the landing page's heading; `''` leaves the page as it is.
 * @returns {string}
 */
export function demoteSiteHeading(html, className) {
  if (!className) return html;
  const open = new RegExp(`<h1(\\s[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*)>`);
  const m = html.match(open);
  if (!m) return html;
  const close = html.indexOf('</h1>', m.index);
  if (close < 0) return html;
  return html.slice(0, m.index) + `<p${m[1]}>` + html.slice(m.index + m[0].length, close) + '</p>' + html.slice(close + 5);
}

/**
 * Computes startup modulepreload tags, per-land preload script and the service worker's lists from `parts.json` and `roamwright.json`.
 *
 * @param {object} options
 * @param {Record<string, string[]>} options.imports Parsed `app/parts.json`.
 * @param {{ files: string[], preload: string[], byAppFile?: Record<string, string[]> }} options.engine Parsed `app/roamwright.json`.
 * @param {string} options.library Three.js, as `addressOf` knows it.
 * @param {string} options.base Base URL path (e.g. `'/world/'`).
 * @param {(file: string) => string} options.addressOf The address of a file under the site: of the app by its name, of the engine by its path.
 * @param {Record<string, string>} options.landParts Map from land id to land builder entry path in `imports`.
 * @param {string} options.crossingStorageKey `sessionStorage` key recording an active cross-land transition.
 * @param {string} [options.addonsPart='node_modules/three/examples/jsm/postprocessing/EffectComposer.js']
 * @returns {{ preloads: string, landPreloads: (land: string) => string, first: string[], later: Record<string, string> }} `landPreloads`
 *   takes the land as a JavaScript expression, and gives the source of the script that fetches its parts. `first` holds the addresses
 *   every visitor needs, `later` the one of each further part.
 */
export function computePreloads({
  imports,
  engine,
  library,
  base,
  addressOf,
  landParts,
  crossingStorageKey,
  addonsPart = 'node_modules/three/examples/jsm/postprocessing/EffectComposer.js',
}) {
  const page = imports['main.js'];
  const lands = {};
  for (const [land, part] of Object.entries(landParts)) {
    if (!imports[part]) throw new Error(`parts.json names no part for ${part}`);
    lands[land] = imports[part].filter(file => !page.includes(file)).map(file => base + addressOf(file));
  }
  const landPreloads = land =>
    `(()=>{const parts=${JSON.stringify(lands)};let land=/[?&]r=/.test(location.search)?null:${land};try{land=JSON.parse(sessionStorage.getItem(${JSON.stringify(crossingStorageKey)})).land}catch{}for(const href of parts[land]??[])document.head.appendChild(Object.assign(document.createElement("link"),{rel:"modulepreload",href}))})()`;

  const isEntry = part => imports[part][0] === part.split('/').pop();
  const entryFiles = Object.keys(imports)
    .filter(isEntry)
    .flatMap(part => imports[part]);
  const withEngine = files => [...files, ...files.flatMap(file => engine.byAppFile?.[file] ?? [])];
  const startup = [...page, ...entryFiles, ...(imports[addonsPart] ?? [])];
  const first = new Set([library, ...engine.preload, ...withEngine(startup), 'app.css'].map(addressOf));
  const later = Object.fromEntries(
    Object.entries(imports)
      .filter(([part, files]) => !isEntry(part) && !first.has(addressOf(files[0])))
      .map(([part, [own]]) => [part, addressOf(own)]),
  );
  return {
    preloads: [library, ...engine.preload, ...page].map(file => `<link rel="modulepreload" href="${base}${addressOf(file)}">`).join(''),
    landPreloads,
    first: [...first],
    later,
  };
}

/**
 * What the service worker remembers of a part a visitor has opened: a few letters made of its name, the same in every build. Two parts
 * may share them; then both are fetched when either was opened. Its source goes into the worker.
 *
 * @param {string} name The part's name in `parts.json`.
 * @returns {string}
 */
export function partMark(name) {
  let mark = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) mark = Math.imul(mark ^ name.charCodeAt(i), 0x01000193);
  return ((mark >>> 0) % 0xffffff).toString(36);
}

/**
 * The service worker's list, short: it is read at every new build. Each file is named once, those of the lasting folder by their names'
 * ends alone. A part is a mark, and what it needs is found by following what each file imports: `service-worker.js` reads the list so.
 *
 * @param {object} options
 * @param {Iterable<string>} options.files Every file of the build, by its path under the site.
 * @param {string[]} options.first Those every visitor needs.
 * @param {Record<string, string>} options.later The file of each further part.
 * @param {(file: string) => string[]} options.importsOf The files a file imports as it loads.
 * @returns {{ files: string, first: number, marks: string, needs: string }} The files: first those every visitor needs, `first` of them,
 *   then those of the parts, in the order of `marks`. `needs` gives for each file but the first ones the numbers of those it imports, in
 *   base 36.
 */
export function shortFileList({ files, first, later, importsOf }) {
  const all = [...new Set([...first, ...Object.values(later), ...files])];
  const at = new Map(all.map((file, index) => [file, index]));
  const PART = new RegExp(`^${PARTS_FOLDER}/part-([0-9a-f]+)\\.js$`);
  const marks = new Map(Object.entries(later).map(([part, file]) => [file, partMark(part)]));
  const needsOf = file => importsOf(file).map(needed => at.get(needed));
  const plain = numbers =>
    numbers
      .filter(number => number >= first.length)
      .map(number => number.toString(36))
      .join(' ');
  return {
    files: all.map(file => file.match(PART)?.[1] ?? file).join(' '),
    first: first.length,
    marks: [...marks.values()].join(' '),
    needs: all
      .slice(first.length)
      .map(file => plain(needsOf(file)))
      .join(),
  };
}

/**
 * Reads a built app, the engine's files and Three.js, and gives each its lasting address in the site.
 *
 * @param {object} options
 * @param {string} options.app The built `app/`.
 * @param {string} options.vendorDir The world's `vendor/`.
 * @param {object} options.engine Parsed `app/roamwright.json`.
 * @param {string} options.threeDir The folder of this release of Three.js in the site.
 * @returns {ReturnType<typeof nameParts> & { addressOf: (file: string) => string }} `addressOf` takes a file of the app by its name, and of
 *   the engine and Three.js by its path under `vendor/`.
 */
function placeParts({ app, vendorDir, engine, threeDir }) {
  const files = new Map();
  const put = (path, from, given) => files.set(path, { code: readFileSync(from, 'utf8'), ...given });
  const plain = file => basename(file).replace(/(?:-[0-9a-f]{8,})?\.(?:js|css)$/, '');
  for (const name of readdirSync(app).sort())
    if (/\.(?:js|css)$/.test(name))
      put(`app/${name}`, join(app, name), { home: engine.homes[name] ?? name, folder: PARTS_FOLDER, name: plain(name) });
  for (const file of engine.files)
    put(`vendor/${file}`, join(vendorDir, file), { home: `engine:${plain(file)}`, folder: dirname(file), name: plain(file) });
  const three = engine.threeFile;
  put(`vendor/three/${three}`, join(vendorDir, 'three', three), { home: 'three', address: threeDir + three });
  // The build names its entries as they are, and every other part by its content.
  const page = ['app/main.js'];
  const workers = [...files.keys()].filter(path => /^app\/[^/]+(?<!-[0-9a-f]{8})\.js$/.test(path) && !page.includes(path));
  const placed = nameParts({ files, page, workers });
  const missing = missingParts(placed.code, placed.words);
  if (missing.length) throw new Error(`the site names files it does not have: ${missing.slice(0, 5).join('; ')}`);
  return {
    ...placed,
    addressOf: file => placed.addresses.get(files.has(`app/${file}`) ? `app/${file}` : `vendor/${file}`),
  };
}

// The kinds of pages that are lists, and what a page of another kind is about in schema.org's words.
const LISTS = ['index', 'section'],
  ABOUT = { place: 'Place' };
// The look of the two pages at the site's root that hold no world.
const PLAIN_STYLE =
  'body{margin:0;background:#14110d;color:#d9cdb4;font:16px/1.5 Georgia,serif;display:grid;place-items:center;min-height:100vh}a{color:#e8c47a}';

/**
 * A description for each page, no two alike: those that would share one begin with their page's name. A page that names another's address as
 * its own may say the same.
 *
 * @param {Array<{ name?: string, desc: string, canonical?: string }>} pages
 * @param {(page: object) => string} describe
 * @returns {Map<object, string>} By the page.
 */
export function describePages(pages, describe) {
  const said = new Map(pages.map(page => [page, describe(page)])),
    count = new Map();
  for (const [page, words] of said) if (!page.canonical) count.set(words, (count.get(words) ?? 0) + 1);
  for (const [page, words] of said)
    if (page.name && !page.canonical && count.get(words) > 1) said.set(page, describe({ ...page, desc: `${page.name}: ${page.desc}` }));
  return said;
}

const wordsOf = page => (page.text ?? []).flatMap(({ paras }) => paras).join(' ');
/**
 * Whether a page of a term, scene, place or person says too little to answer a search. A list is never thin: its links are what it is for.
 * @param {{ kind?: string, desc: string, text?: { paras: string[] }[] }} page The page.
 * @param {number} leastWords How many words of its own it has to have.
 * @returns {boolean} True where it has fewer.
 */
export const isThin = (page, leastWords) =>
  !!page.kind && !LISTS.includes(page.kind) && (wordsOf(page) || page.desc).split(/\s+/).length < leastWords;

const BUILD_TIME = /<time\b[^>]*>[^<]*<\/time>/; // when the page was built is no change of it
const shortHash = text => createHash('sha256').update(text).digest('hex').slice(0, 10);

// The day the world's sources last changed, or today where git cannot say.
function lastChange(repoRoot) {
  let day = '';
  try {
    day = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'src'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {}
  return day || new Date().toISOString().slice(0, 10);
}

/**
 * Generates the complete publish-only static site directory from a built `index.html` and `app/`.
 *
 * @param {object} config
 * @param {string} config.built Path to built `index.html`.
 * @param {string} config.outDir Subdirectory inside the site root (e.g. `.site/world`).
 * @param {string} config.base URL base path (e.g. `'/world/'`).
 * @param {string} config.origin Public origin (e.g. `'https://example.com'`).
 * @param {string} config.siteName Human-readable site title.
 * @param {Array<object>} config.pages The pages, as `sitePages()` gives them (`{ path, title, name, kind, desc, text, section,
 *   links, canonical }`). One with a `canonical` names that page's address as its own, and is left out of the sitemap.
 * @param {Record<string, string>} config.landParts Map from land id to land builder entry path.
 * @param {(path: string) => string} config.landOfPath Maps a route path to its land id.
 * @param {(path: string) => number | null} [config.stepsOfPath] How many steps the loading bar counts until the visitor stands at an
 *   address: written into its page, so that the first line has the right number. Null leaves it to `boot.steps` of the page.
 * @param {string} config.crossingStorageKey `sessionStorage` key for cross-land navigation.
 * @param {string[]} config.cleanDirs Top-level route directories wiped before regenerating.
 * @param {object} config.homeJsonLd Additional JSON-LD properties merged onto the root WebSite/VideoGame schema object.
 * @param {(page: object) => object | null} [config.articleJsonLd] What the world adds to the structured data of a page that tells
 *   of a term, scene, place or person (an `Article`: what else it is `about`, what it `isBasedOn`); null leaves the article out. That
 *   it is about the one it is named for is told anyway: a `Place`, or a `Thing` unless `aboutType` says more (`'Person'`).
 * @param {{ file: string, alt: string }} [config.shareImage] The picture shown wherever a page's address is shared: a PNG or JPEG,
 *   best 1200 by 630. Without one it is the largest icon.
 * @param {Record<string, [string, string]>} [config.pageDates={}] What the live site keeps of the day each page last changed
 *   (`fetchPageDates` of sitemap.mjs), so that only what has changed since is told as changed.
 * @param {{ background: string, theme: string }} config.manifestColors Web app manifest colours.
 * @param {number[]} [config.iconSizes=[180, 192, 512]]
 * @param {(size: number) => Buffer} config.iconPng Procedural PNG icon renderer.
 * @param {{ cachePrefix?: string }} [config.serviceWorker] Cache names of the built-in service worker.
 * @param {string} [config.analyticsId=''] Optional Google Analytics measurement id (omitted when empty).
 * @param {object} config.esbuild esbuild module for inline script and service worker minification.
 * @param {string | number} config.revision Three.js `REVISION`.
 * @param {string} config.vendorDir Path to local `vendor/` directory.
 * @param {string} config.enginePackageDir Path to installed `roamwright` package directory.
 * @param {string} config.repoRoot Repository root used for git `lastmod` lookup.
 * @param {string[]} [config.unlisted=[]] Top-level paths kept out of the sitemap and written `noindex, follow` (`isUnlisted`).
 * @param {number} [config.leastWords=0] A page of a term, scene, place or person with fewer words of its own is written `noindex, follow` and
 *   left out of the sitemap: a line about someone met once answers no search, and many such pages speak against the rest.
 * @param {string} [config.siteHeading=''] Class of the landing page's own `<h1>` in the built page, written as a `<p>` on
 *   every other page so each has one top-level heading (`demoteSiteHeading`).
 * @param {string[]} [config.beside=[]] The addresses of other worlds at the same origin (`/town/`): who asks for a page of theirs that is not there is led to
 *   that world and not to this one, and who asks for a place it does not have is told so there.
 * @returns {{ pageCount: number, partCount: number, hash: string }}
 */
export function buildStaticSite({
  built,
  outDir,
  base,
  origin,
  siteName,
  pages,
  landParts,
  landOfPath,
  stepsOfPath = () => null,
  crossingStorageKey,
  cleanDirs = [],
  homeJsonLd = {},
  articleJsonLd = null,
  shareImage = null,
  pageDates = {},
  manifestColors = { background: '#070d10', theme: '#0d1420' },
  iconSizes = [180, 192, 512],
  iconPng,
  serviceWorker = {},
  analyticsId = '',
  esbuild,
  revision,
  vendorDir,
  enginePackageDir,
  repoRoot,
  unlisted = [],
  leastWords = 0,
  siteHeading = '',
  beside = [],
}) {
  const url = p => origin + base + (p ? p + '/' : '');
  let page = readFileSync(built, 'utf8');
  const app = join(dirname(resolve(built)), 'app');
  if (!page.includes('"./app/main.js"') || !page.includes('"./app/app.css"')) {
    throw new Error(`${built} does not name ./app/main.js and ./app/app.css: is it the built page?`);
  }
  const threeDir = `three-r${revision}/`;
  const engine = JSON.parse(readFileSync(join(app, 'roamwright.json'), 'utf8'));
  const { code, words, imports: importsOf, addressOf } = placeParts({ app, vendorDir, engine, threeDir });
  page = page.replace(/"\.\/app\/([^"]+)"/g, (whole, file) => `"${base}${addressOf(file)}"`);
  const library = `three/${engine.threeFile}`;
  const { preloads, landPreloads, first, later } = computePreloads({
    imports: JSON.parse(readFileSync(join(app, 'parts.json'), 'utf8')),
    engine,
    library,
    base,
    addressOf,
    landParts,
    crossingStorageKey,
  });
  // Every content-named file and the page that asks for them: a build is another one when any of these is.
  const hash = shortHash([...code.keys()].sort().join() + page.replace(BUILD_TIME, ''));
  // Before anything that loads a module: a browser takes no map after that.
  const importMap = `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(Object.entries(words).map(([word, file]) => [word, base + file])) })}</script>`;

  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(outDir)) {
    if (/^(?:app-[0-9a-f]+|three-r\d+|roamwright|parts)$/.test(f)) rmSync(join(outDir, f), { recursive: true, force: true });
  }
  for (const d of cleanDirs) rmSync(join(outDir, d), { recursive: true, force: true });
  for (const [address, text] of code) {
    mkdirSync(dirname(join(outDir, address)), { recursive: true });
    writeFileSync(join(outDir, address), text);
  }
  cpSync(join(vendorDir, 'three/LICENSE'), join(outDir, threeDir, 'LICENSE'));
  cpSync(join(enginePackageDir, 'licenses'), join(outDir, 'licenses/roamwright'), { recursive: true });
  cpSync(join(enginePackageDir, 'LICENSE'), join(outDir, 'licenses/roamwright/LICENSE'));

  for (const size of iconSizes) writeFileSync(join(outDir, `icon-${size}.png`), iconPng(size));
  writeFileSync(
    join(outDir, 'manifest.webmanifest'),
    JSON.stringify({
      name: siteName,
      short_name: siteName,
      start_url: base,
      scope: base,
      display: 'fullscreen',
      orientation: 'any',
      background_color: manifestColors.background,
      theme_color: manifestColors.theme,
      icons: iconSizes.slice(1).map(size => ({
        src: `${base}icon-${size}.png`,
        sizes: `${size}x${size}`,
        type: 'image/png',
        purpose: 'any maskable',
      })),
    }),
  );

  const picture = shareImage && {
    url: `${origin}${base}${basename(shareImage.file)}`,
    ...pictureSize(shareImage.file),
    alt: shareImage.alt,
  };
  if (picture) cpSync(shareImage.file, join(outDir, basename(shareImage.file)));
  const largest = Math.max(...iconSizes);
  const image = picture ?? { url: `${origin}${base}icon-${largest}.png`, width: largest, height: largest, alt: siteName };

  const changed = lastChange(repoRoot);
  const listed = new Set(pages.filter(p => !p.canonical && !isUnlisted(p.path, unlisted) && !isThin(p, leastWords)));
  const descriptions = describePages(pages, p => describePage(p.desc, wordsOf(p)));
  // A page that is a list changes with its links; of any other they only lead on.
  const dates = datePages(
    pages.map(p => ({ path: p.path, mark: pageMark([p.title, p.desc, p.text ?? p.links]) })),
    pageDates,
    changed,
  );
  writeFileSync(join(outDir, PAGE_DATES), JSON.stringify(dates));

  // The structured data of a page: what it is, the way to it, and of one that tells of something, the article.
  function dataOf(entry, description) {
    const site = { '@id': url('') + '#site' };
    if (!entry.path)
      return [
        {
          '@type': ['WebSite', 'VideoGame'],
          ...site,
          name: siteName,
          url: url(''),
          description: entry.desc,
          image: image.url,
          inLanguage: 'en',
          genre: ['Fantasy', 'Exploration'],
          gamePlatform: 'Web browser',
          applicationCategory: 'Game',
          operatingSystem: 'Any',
          ...homeJsonLd,
        },
      ];
    const here = url(entry.path);
    const { aboutType = ABOUT[entry.kind] ?? 'Thing', ...told } = (!LISTS.includes(entry.kind) && articleJsonLd?.(entry)) || {},
      article = Object.keys(told).length ? told : null;
    const way = [
      { name: siteName, url: url('') },
      ...(entry.section ? [{ name: entry.section.name, url: url(entry.section.path) }] : []),
      { name: entry.name, url: here },
    ];
    return [
      {
        ...(article
          ? { '@type': 'Article', headline: entry.name, articleSection: entry.section?.name, mainEntityOfPage: here, image: image.url }
          : { '@type': entry.kind ? 'CollectionPage' : 'WebPage', name: entry.heading ?? entry.name, url: here }),
        description,
        inLanguage: 'en',
        dateModified: dates[entry.path][1],
        isPartOf: site,
        ...article,
        ...(article && { about: [{ '@type': aboutType, name: entry.name, url: here }, article.about ?? []].flat() }),
      },
      breadcrumbs(way),
    ];
  }

  function head(entry) {
    const description = descriptions.get(entry);
    return (
      pageHead({
        title: entry.title,
        description,
        url: url(entry.canonical ?? entry.path),
        siteName,
        image,
        data: dataOf(entry, description),
        listed: listed.has(entry) || !!entry.canonical,
      }) + `<link rel="manifest" href="${base}manifest.webmanifest"><link rel="apple-touch-icon" href="${base}icon-180.png">`
    );
  }

  const card = p => pageCard(p, { base, siteName });

  // The landing page holds all of its build, so that nothing waits for one more answer. The thousands of others stand still from one
  // build to the next: they load the start script.
  const START = 'start.js';
  const { page: still, start } = liftBuild(page, { appFolder: `${base}${PARTS_FOLDER}/`, src: base + START, links: importMap + preloads });
  const tellBuild = `window.worldBuild=${JSON.stringify(hash)};`;

  writeFileSync(join(outDir, 'version.json'), JSON.stringify({ build: hash, three: addressOf(library) }));
  const worker = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
    .replace('__PART_MARK__', String(partMark))
    .replace('__SERVICE_WORKER__', () =>
      JSON.stringify({
        build: hash,
        base,
        cachePrefix: serviceWorker.cachePrefix ?? `roamwright:${base}`,
        shell: shortHash(still),
        ...shortFileList({ files: code.keys(), first, later, importsOf: file => importsOf.get(file) }),
      }),
    );
  writeFileSync(join(outDir, 'sw.js'), bundleScript(esbuild, worker));

  const countVisits = analyticsId
    ? `<script>if(!navigator.webdriver){window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','${analyticsId}');const t=document.createElement('script');t.async=true;t.src='https://www.googletagmanager.com/gtag/js?id=${analyticsId}';document.head.appendChild(t)}</script>`
    : '';
  const upToDate = `fetch(${JSON.stringify(base + 'version.json')},{cache:"no-store"}).then(r=>r.json()).then(v=>{if(v.build!==${JSON.stringify(hash)}&&!location.search.includes("b="+v.build)){const q=new URLSearchParams(location.search);q.set("b",v.build);location.replace(location.pathname+"?"+q)}}).catch(()=>{})`;

  writeFileSync(
    join(outDir, START),
    bundleScript(esbuild, [tellBuild, upToDate, start, landPreloads('document.currentScript.dataset.land')].join('\n')),
  );
  const landing = page.replace('</head>', () => `${preloads}<script>${landPreloads(JSON.stringify(landOfPath('')))}</script></head>`);
  const inlineCache = new Map();
  for (const entry of pages) {
    let html = (entry.path ? stepsOfPage(landOfPage(still, landOfPath(entry.path)), stepsOfPath(entry.path)) : landing)
      .replace(
        /<title>[^<]*<\/title>/,
        () => head(entry) + (entry.path ? '' : `<script>${tellBuild}${upToDate}</script>${importMap}`) + countVisits,
      )
      .replace(PAGE_CARD_PLACE, () => card(entry));
    if (entry.path) html = demoteSiteHeading(html, siteHeading);
    const dir = join(outDir, entry.path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), bundleInlineScripts(esbuild, html, inlineCache));
  }

  writeFileSync(join(outDir, 'sitemap.xml'), sitemapText([...listed].map(p => ({ url: url(p.path), day: dates[p.path][1] }))));
  const root = join(outDir, '..');
  writeFileSync(join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${origin}${base}sitemap.xml\n`);
  writeFileSync(
    join(root, 'index.html'),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(siteName)}</title><meta http-equiv="refresh" content="0; url=${base}"><link rel="canonical" href="${url('')}"><style>${PLAIN_STYLE}</style></head><body><p><a href="${base}">${escapeHtml(siteName)}</a></p></body></html>\n`,
  );
  writeFileSync(
    join(root, '404.html'),
    bundleInlineScripts(
      esbuild,
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>No such page · ${escapeHtml(siteName)}</title><style>${PLAIN_STYLE}</style><script>var b='${base}',p=location.pathname,o=${JSON.stringify(beside)}.filter(function(w){return p.indexOf(w)===0})[0];location.replace(o?p.indexOf(o+'location/')===0?o+'?r='+encodeURIComponent(p.slice(o.length).replace(/\\/+$/,''))+location.search.replace('?','&'):o:p.indexOf(b)===0&&p.length>b.length?b+'?r='+encodeURIComponent(p.slice(b.length).replace(/\\/+$/,''))+location.hash:b);</script></head><body><noscript><h1>There is no page here</h1><p>See ${[['', siteName], ...pages.filter(p => p.kind === 'index' && listed.has(p)).map(p => [p.path + '/', p.name])].map(([path, name]) => `<a href="${base}${path}">${escapeHtml(name)}</a>`).join(' · ')}</p></noscript></body></html>\n`,
      inlineCache,
    ),
  );
  const own = new Set(pages.map(({ path }) => (path ? `${path}/index.html` : 'index.html')));
  assertPagesFound(outDir, file => own.has(file), { address: url('') });
  return { pageCount: pages.length, partCount: code.size, hash };
}
