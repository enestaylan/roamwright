// Static site generator for worlds built on Roamwright.
// Copies content-hashed app bundles, Three.js, and Roamwright bundles into a publish directory,
// writes one SEO-annotated HTML page per world route, generates modulepreload tags, manifest,
// icons, service worker, sitemap.xml, robots.txt, root redirect index.html, and SPA 404.html.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { bundleInlineScripts, bundleScript } from './browser-scripts.mjs';
import { pageCard } from '../runtime/site-pages.js';

/**
 * Escapes HTML special characters for safe attribute and text interpolation.
 *
 * @param {string} s
 * @returns {string}
 */
export const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Clips a description string cleanly at a word boundary to at most `max` characters.
 *
 * @param {string} s
 * @param {number} [max=160]
 * @returns {string}
 */
export const clipDescription = (s, max = 160) =>
  s.length <= max ? s : s.slice(0, s.lastIndexOf(' ', max - 1)).replace(/[,;:.]$/, '') + '…';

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
 * @returns {{ preloads: string, landPreloads: (land: string) => string, firstFiles: string[], laterParts: Record<string, string[]>, landScenes: Record<string, string[]>, partEngineFiles: Record<string, string[]> }}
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
    `<script>(()=>{const parts=${JSON.stringify(lands)};let land=/[?&]r=/.test(location.search)?null:${JSON.stringify(land)};try{land=JSON.parse(sessionStorage.getItem(${JSON.stringify(crossingStorageKey)})).land}catch{}for(const href of parts[land]??[])document.head.appendChild(Object.assign(document.createElement("link"),{rel:"modulepreload",href}))})()</script>`;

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

/**
 * Generates the complete publish-only static site directory from a built `index.html` and `app/`.
 *
 * @param {object} config
 * @param {string} config.built Path to built `index.html`.
 * @param {string} config.outDir Subdirectory inside the site root (e.g. `.site/world`).
 * @param {string} config.base URL base path (e.g. `'/world/'`).
 * @param {string} config.origin Public origin (e.g. `'https://example.com'`).
 * @param {string} config.siteName Human-readable site title.
 * @param {Array<object>} config.pages Route descriptor list (`{ path, title, name, desc, text, section, links }`).
 * @param {Record<string, string>} config.landParts Map from land id to land builder entry path.
 * @param {(path: string) => string} config.landOfPath Maps a route path to its land id.
 * @param {(part: string) => string | null} [config.landPartForScene] Maps a scene-script part key to its land builder part key.
 * @param {string} config.crossingStorageKey `sessionStorage` key for cross-land navigation.
 * @param {string[]} config.cleanDirs Top-level route directories wiped before regenerating.
 * @param {object} config.homeJsonLd Additional JSON-LD properties merged onto the root WebSite/VideoGame schema object.
 * @param {{ background: string, theme: string }} config.manifestColors Web app manifest colours.
 * @param {number[]} [config.iconSizes=[180, 192, 512]]
 * @param {(size: number) => Buffer} config.iconPng Procedural PNG icon renderer.
 * @param {{ cachePrefix?: string, partAliases?: Record<string, string> }} [config.serviceWorker] Cache names and renamed part IDs for the built-in service worker.
 * @param {string} [config.serviceWorkerSource] Custom template text with `__BUILD__`, `__BASE__`, `__FIRST__`, `__PARTS__`, `__SCENES__`.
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
  landPartForScene = null,
  crossingStorageKey,
  cleanDirs = [],
  homeJsonLd = {},
  manifestColors = { background: '#070d10', theme: '#0d1420' },
  iconSizes = [180, 192, 512],
  iconPng,
  serviceWorker = {},
  serviceWorkerSource,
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
  page = page.replace('</head>', preloads + '</head>');

  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(outDir)) {
    if (/^(?:app-[0-9a-f]+|three-r\d+)$/.test(f)) rmSync(join(outDir, f), { recursive: true, force: true });
  }
  for (const d of cleanDirs) rmSync(join(outDir, d), { recursive: true, force: true });
  cpSync(app, join(outDir, appDir), { recursive: true, filter: f => !BUILD_ONLY.has(basename(f)) });
  for (const part of parts.filter(part => part.endsWith('.js'))) {
    const file = join(outDir, appDir, part);
    writeFileSync(
      file,
      readFileSync(file, 'utf8').replaceAll('"../vendor/three/', `"../${threeDir}`).replaceAll('"../vendor/roamwright/', '"../roamwright/'),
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

  const shareIcon = Math.max(...iconSizes); // the largest icon, square, stands for every page when it is shared
  function head(p) {
    const desc = clipDescription(p.desc);
    const crumbs = [{ name: siteName, item: url('') }];
    if (p.section) crumbs.push({ name: p.section });
    if (p.path) crumbs.push({ name: p.name, item: url(p.path) });
    const data = p.path
      ? {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: p.name,
          description: desc,
          url: url(p.path),
          isPartOf: { '@id': url('') + '#site' },
          breadcrumb: {
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map((c, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: c.name,
              ...(c.item && { item: c.item }),
            })),
          },
        }
      : {
          '@context': 'https://schema.org',
          '@type': ['WebSite', 'VideoGame'],
          '@id': url('') + '#site',
          name: siteName,
          url: url(''),
          description: desc,
          inLanguage: 'en',
          genre: ['Fantasy', 'Exploration'],
          gamePlatform: 'Web browser',
          applicationCategory: 'Game',
          operatingSystem: 'Any',
          ...homeJsonLd,
        };
    return [
      `<title>${escapeHtml(p.title)}</title>`,
      `<meta name="description" content="${escapeHtml(desc)}">`,
      `<link rel="canonical" href="${url(p.path)}">`,
      `<link rel="manifest" href="${base}manifest.webmanifest">`,
      `<link rel="apple-touch-icon" href="${base}icon-180.png">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="${siteName}">`,
      `<meta property="og:title" content="${escapeHtml(p.title)}">`,
      `<meta property="og:description" content="${escapeHtml(desc)}">`,
      `<meta property="og:url" content="${url(p.path)}">`,
      `<meta property="og:image" content="${origin}${base}icon-${shareIcon}.png">`,
      `<meta property="og:image:width" content="${shareIcon}">`,
      `<meta property="og:image:height" content="${shareIcon}">`,
      `<meta property="og:image:alt" content="${escapeHtml(siteName)}">`,
      `<meta name="twitter:card" content="summary">`,
      ...(isUnlisted(p.path, unlisted) ? ['<meta name="robots" content="noindex, follow">'] : []),
      `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
    ].join('');
  }

  const card = p => pageCard(p, { base, siteName });

  writeFileSync(join(outDir, 'version.json'), JSON.stringify({ build: hash, three: threeDir + engine.threeFile }));
  const worker = serviceWorkerSource
    ? serviceWorkerSource
        .replace("'__BUILD__'", JSON.stringify(hash))
        .replace("'__BASE__'", JSON.stringify(base))
        .replace('__FIRST__', JSON.stringify([...new Set([...firstFiles, ...engine.files.map(file => base + file)])]))
        .replace('__PARTS__', JSON.stringify(laterParts))
        .replace('__SCENES__', JSON.stringify(landScenes))
    : readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8').replace('__SERVICE_WORKER__', () =>
        JSON.stringify({
          build: hash,
          base,
          cachePrefix: serviceWorker.cachePrefix ?? `roamwright:${base}`,
          partAliases: serviceWorker.partAliases ?? {},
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
  const upToDate = `<script>fetch(${JSON.stringify(base + 'version.json')},{cache:"no-store"}).then(r=>r.json()).then(v=>{if(v.build!==${JSON.stringify(hash)}&&!location.search.includes("b="+v.build)){const q=new URLSearchParams(location.search);q.set("b",v.build);location.replace(location.pathname+"?"+q)}}).catch(()=>{})</script>`;

  const inlineCache = new Map();
  for (const p of pages) {
    let html = page
      .replace(/<title>[^<]*<\/title>/, head(p) + upToDate + countVisits)
      .replace('</head>', landPreloads(landOfPath(p.path)) + '</head>');
    html = html.replace(/<section id="t-route" hidden><\/section>/, card(p));
    if (p.path) html = demoteSiteHeading(html, siteHeading);
    const dir = join(outDir, p.path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), bundleInlineScripts(esbuild, html, inlineCache));
  }

  let changed = '';
  try {
    changed = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'src'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {}
  changed ||= new Date().toISOString().slice(0, 10);
  writeFileSync(
    join(outDir, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      pages
        .filter(p => !isUnlisted(p.path, unlisted))
        .map(p => `<url><loc>${url(p.path)}</loc><lastmod>${changed}</lastmod></url>`)
        .join('') +
      '</urlset>\n',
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
