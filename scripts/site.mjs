// Static site generator for worlds built on Roamwright.
// Copies content-hashed app bundles, Three.js, and Roamwright bundles into a publish directory,
// writes one SEO-annotated HTML page per world route, generates modulepreload tags, manifest,
// icons, service worker, sitemap.xml, robots.txt, root redirect index.html, and SPA 404.html.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { bundleInlineScripts, bundleScript } from './browser-scripts.mjs';
import { breadcrumbs, describePage, pageHead } from '../runtime/pages/page-head.js';
import { landOfPage, liftBuild, stepsOfPage } from './start-script.mjs';
import { pictureSize } from './picture-size.mjs';
import { datePages, PAGE_DATES, pageMark, sitemapText } from './sitemap.mjs';
import { escapeHtml } from '../runtime/pages/html-text.js';
import { PAGE_CARD_PLACE } from '../runtime/loading/title-markup.js';
import { pageCard } from '../runtime/wiki/site-pages.js';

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
 * Computes startup modulepreload tags, per-land preload script, service-worker initial files,
 * lazy parts map, and per-land scene script lists from `parts.json` and `roamwright.json`.
 *
 * @param {object} options
 * @param {Record<string, string[]>} options.imports Parsed `app/parts.json`.
 * @param {{ files: string[], preload: string[], byAppFile?: Record<string, string[]> }} options.engine Parsed `app/roamwright.json`.
 * @param {string} options.base Base URL path (e.g. `'/world/'`).
 * @param {string} options.appDir Content-hashed app folder name (e.g. `'app-0123456789/'`).
 * @param {string} options.library URL of self-hosted Three.js module.
 * @param {Record<string, string>} options.landParts Map from land id to land builder entry path in `imports`.
 * @param {string} options.crossingStorageKey `sessionStorage` key recording an active cross-land transition.
 * @param {string} [options.addonsPart='node_modules/three/examples/jsm/postprocessing/EffectComposer.js']
 * @param {string} [options.sceneScriptPrefix='data/scene-scripts/']
 * @param {(part: string) => string | null} [options.landPartForScene] Maps a scene-script part key to its land builder part key.
 * @returns {{ preloads: string, landPreloads: (land: string) => string, firstFiles: string[], laterParts: Record<string, string[]>, landScenes: Record<string, string[]>, partEngineFiles: Record<string, string[]> }} `landPreloads` takes the land as
 *   a JavaScript expression, and gives the source of the script that fetches its parts.
 */
export function computePreloads({
  imports,
  engine,
  base,
  appDir,
  library,
  landParts,
  crossingStorageKey,
  addonsPart = 'node_modules/three/examples/jsm/postprocessing/EffectComposer.js',
  sceneScriptPrefix = 'data/scene-scripts/',
  landPartForScene = null,
}) {
  const href = file => `${base}${appDir}${file}`;
  const engineURL = file => base + file;
  const page = imports['main.js'];
  const lands = {};
  for (const [land, part] of Object.entries(landParts)) {
    if (!imports[part]) throw new Error(`parts.json names no part for ${part}`);
    lands[land] = imports[part].filter(file => !page.includes(file)).map(href);
  }
  const landPreloads = land =>
    `(()=>{const parts=${JSON.stringify(lands)};let land=/[?&]r=/.test(location.search)?null:${land};try{land=JSON.parse(sessionStorage.getItem(${JSON.stringify(crossingStorageKey)})).land}catch{}for(const href of parts[land]??[])document.head.appendChild(Object.assign(document.createElement("link"),{rel:"modulepreload",href}))})()`;

  const isEntry = part => imports[part][0] === part.split('/').pop();
  const entryFiles = Object.keys(imports)
    .filter(isEntry)
    .flatMap(part => imports[part]);
  const addons = imports[addonsPart] ?? [];
  const entryScripts = [...new Set([...page, ...entryFiles, ...addons])];
  const engineFilesFor = files => files.flatMap(file => engine.byAppFile?.[file] ?? []).map(engineURL);
  const first = new Set([
    library,
    ...engine.preload.map(engineURL),
    ...engineFilesFor(entryScripts),
    ...entryScripts.map(href),
    href('app.css'),
  ]);

  const landScenes = {};
  if (landPartForScene) {
    for (const part of Object.keys(imports).filter(p => p.startsWith(sceneScriptPrefix))) {
      const land = landPartForScene(part);
      if (land) (landScenes[land] ??= []).push(...imports[part].filter(file => !page.includes(file)));
    }
  }

  const laterParts = Object.fromEntries(
    Object.entries(imports)
      .filter(([part, files]) => !isEntry(part) && !first.has(href(files[0])))
      .map(([part, files]) => [part, files.filter(file => !first.has(href(file)))]),
  );
  const partEngineFiles = {};
  for (const part of Object.keys(laterParts)) {
    const files = [...new Set(engineFilesFor(imports[part]))].filter(file => !first.has(file));
    if (files.length) partEngineFiles[part] = files;
  }

  return {
    preloads: [library, ...engine.preload.map(engineURL), ...page.map(href)].map(h => `<link rel="modulepreload" href="${h}">`).join(''),
    landPreloads,
    firstFiles: [...first],
    laterParts,
    landScenes,
    partEngineFiles,
  };
}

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
 * @param {(part: string) => string | null} [config.landPartForScene] Maps a scene-script part key to its land builder part key.
 * @param {string} config.crossingStorageKey `sessionStorage` key for cross-land navigation.
 * @param {string[]} config.cleanDirs Top-level route directories wiped before regenerating.
 * @param {object} config.homeJsonLd Additional JSON-LD properties merged onto the root WebSite/VideoGame schema object.
 * @param {(page: object) => object | null} [config.articleJsonLd] What the world adds to the structured data of a page that tells
 *   of a term, scene, place or person (an `Article`: what it is `about`, what it `isBasedOn`); null leaves the article out.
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
 * @param {string} [config.siteHeading=''] Class of the landing page's own `<h1>` in the built page, written as a `<p>` on
 *   every other page so each has one top-level heading (`demoteSiteHeading`).
 * @returns {{ pageCount: number, appDir: string, partCount: number, hash: string }}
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
  landPartForScene = null,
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
  siteHeading = '',
}) {
  const url = p => origin + base + (p ? p + '/' : '');
  let page = readFileSync(built, 'utf8');
  const app = join(dirname(resolve(built)), 'app');
  const PARTS_LIST = 'parts.json';
  const BUILD_ONLY = new Set([PARTS_LIST, 'roamwright.json']);
  const parts = readdirSync(app)
    .filter(f => !BUILD_ONLY.has(f))
    .sort();
  if (!page.includes('"./app/main.js"') || !page.includes('"./app/app.css"')) {
    throw new Error(`${built} does not name ./app/main.js and ./app/app.css: is it the built page?`);
  }
  const digest = createHash('sha1');
  for (const part of parts) digest.update(part).update(readFileSync(join(app, part)));
  const hash = digest.digest('hex').slice(0, 10);
  const appDir = `app-${hash}/`;
  page = page.replaceAll('"./app/', `"${base}${appDir}`);

  const threeDir = `three-r${revision}/`;
  const engine = JSON.parse(readFileSync(join(app, 'roamwright.json'), 'utf8'));
  const library = `${base}${threeDir}${engine.threeFile}`;
  const { preloads, landPreloads, firstFiles, laterParts, landScenes, partEngineFiles } = computePreloads({
    imports: JSON.parse(readFileSync(join(app, PARTS_LIST), 'utf8')),
    engine,
    base,
    appDir,
    library,
    landParts,
    crossingStorageKey,
    landPartForScene,
  });

  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(outDir)) {
    if (/^(?:app-[0-9a-f]+|three-r\d+)$/.test(f)) rmSync(join(outDir, f), { recursive: true, force: true });
  }
  for (const d of cleanDirs) rmSync(join(outDir, d), { recursive: true, force: true });
  cpSync(app, join(outDir, appDir), { recursive: true, filter: f => !BUILD_ONLY.has(basename(f)) && !f.endsWith('.js') });
  for (const part of parts.filter(part => part.endsWith('.js'))) {
    const code = readFileSync(join(app, part), 'utf8');
    writeFileSync(
      join(outDir, appDir, part),
      code.replaceAll('"../vendor/three/', `"../${threeDir}`).replaceAll('"../vendor/roamwright/', '"../roamwright/'),
    );
  }
  rmSync(join(outDir, threeDir), { recursive: true, force: true });
  mkdirSync(join(outDir, threeDir));
  for (const name of [engine.threeFile, 'LICENSE']) cpSync(join(vendorDir, 'three', name), join(outDir, threeDir, name));
  rmSync(join(outDir, 'roamwright'), { recursive: true, force: true });
  for (const file of engine.files) {
    const target = join(outDir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(join(vendorDir, file), 'utf8').replaceAll('"../../three/', `"../../${threeDir}`));
  }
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
  const wordsOf = p => (p.text ?? []).flatMap(({ title, paras }) => [title, ...paras].filter(Boolean)).join(' ');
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
    const article = entry.kind && entry.kind !== 'index' && entry.kind !== 'section' ? articleJsonLd?.(entry) : null;
    const way = [
      { name: siteName, url: url('') },
      ...(entry.section ? [{ name: entry.section.name, url: url(entry.section.path) }] : []),
      { name: entry.name, url: here },
    ];
    return [
      {
        ...(article
          ? { '@type': 'Article', headline: entry.name, articleSection: entry.section?.name, mainEntityOfPage: here }
          : { '@type': 'WebPage', name: entry.name, url: here }),
        description,
        inLanguage: 'en',
        dateModified: dates[entry.path][1],
        isPartOf: site,
        ...article,
      },
      breadcrumbs(way),
    ];
  }

  function head(entry) {
    const description = describePage(entry.desc, wordsOf(entry));
    return (
      pageHead({
        title: entry.title,
        description,
        url: url(entry.canonical ?? entry.path),
        siteName,
        image,
        data: dataOf(entry, description),
        listed: !isUnlisted(entry.path, unlisted),
      }) + `<link rel="manifest" href="${base}manifest.webmanifest"><link rel="apple-touch-icon" href="${base}icon-180.png">`
    );
  }

  const card = p => pageCard(p, { base, siteName });

  writeFileSync(join(outDir, 'version.json'), JSON.stringify({ build: hash, three: threeDir + engine.threeFile }));
  const worker = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8').replace('__SERVICE_WORKER__', () =>
    JSON.stringify({
      build: hash,
      base,
      cachePrefix: serviceWorker.cachePrefix ?? `roamwright:${base}`,
      first: firstFiles,
      parts: laterParts,
      scenes: landScenes,
      partEngineFiles,
      vendor: [library, ...engine.files.map(file => base + file)],
    }),
  );
  writeFileSync(join(outDir, 'sw.js'), bundleScript(esbuild, worker));

  const countVisits = analyticsId
    ? `<script>if(!navigator.webdriver){window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','${analyticsId}');const t=document.createElement('script');t.async=true;t.src='https://www.googletagmanager.com/gtag/js?id=${analyticsId}';document.head.appendChild(t)}</script>`
    : '';
  const upToDate = `fetch(${JSON.stringify(base + 'version.json')},{cache:"no-store"}).then(r=>r.json()).then(v=>{if(v.build!==${JSON.stringify(hash)}&&!location.search.includes("b="+v.build)){const q=new URLSearchParams(location.search);q.set("b",v.build);location.replace(location.pathname+"?"+q)}}).catch(()=>{})`;

  // The landing page holds all of its build, so that nothing waits for one more answer. The thousands of others stand still from one
  // build to the next: they load the start script.
  const START = 'start.js';
  const { page: still, start } = liftBuild(page, { appFolder: appDir, src: base + START, links: preloads });
  writeFileSync(
    join(outDir, START),
    bundleScript(esbuild, [upToDate, start, landPreloads('document.currentScript.dataset.land')].join('\n')),
  );
  const landing = page.replace('</head>', () => `${preloads}<script>${landPreloads(JSON.stringify(landOfPath('')))}</script></head>`);
  const inlineCache = new Map();
  for (const entry of pages) {
    let html = (entry.path ? stepsOfPage(landOfPage(still, landOfPath(entry.path)), stepsOfPath(entry.path)) : landing)
      .replace(/<title>[^<]*<\/title>/, () => head(entry) + (entry.path ? '' : `<script>${upToDate}</script>`) + countVisits)
      .replace(PAGE_CARD_PLACE, () => card(entry));
    if (entry.path) html = demoteSiteHeading(html, siteHeading);
    const dir = join(outDir, entry.path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), bundleInlineScripts(esbuild, html, inlineCache));
  }

  writeFileSync(
    join(outDir, 'sitemap.xml'),
    sitemapText(pages.filter(p => !p.canonical && !isUnlisted(p.path, unlisted)).map(p => ({ url: url(p.path), day: dates[p.path][1] }))),
  );
  const root = join(outDir, '..');
  writeFileSync(join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${origin}${base}sitemap.xml\n`);
  writeFileSync(
    join(root, 'index.html'),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(siteName)}</title><meta http-equiv="refresh" content="0; url=${base}"><link rel="canonical" href="${url('')}"><style>body{margin:0;background:#14110d;color:#d9cdb4;font:16px/1.5 Georgia,serif;display:grid;place-items:center;min-height:100vh}a{color:#e8c47a}</style></head><body><p><a href="${base}">${escapeHtml(siteName)}</a></p></body></html>\n`,
  );
  writeFileSync(
    join(root, '404.html'),
    bundleInlineScripts(
      esbuild,
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${escapeHtml(siteName)}</title><script>var b='${base}',p=location.pathname;location.replace(p.indexOf(b)===0&&p.length>b.length?b+'?r='+encodeURIComponent(p.slice(b.length).replace(/\\/+$/,''))+location.hash:b);</script></head><body></body></html>\n`,
      inlineCache,
    ),
  );
  return { pageCount: pages.length, appDir, partCount: parts.length, hash };
}
