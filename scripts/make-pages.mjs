/**
 * Makes the pages of a world small enough to publish: every module a page loads, the engine's and Three.js's too, goes minified into one
 * folder named by its contents, its shaders without comments and spaces, and beside each file stands its Brotli copy. A publish
 * can so never mix with what a browser has kept of the one before: a page asks for its own version's files, whole. A page that imports what
 * is not there stops the build with that import's name.
 *
 * A page that opens on a title of its own (`openTitle`) says so by a script ahead of the world's, `<script type="module" data-title="./title.js">`,
 * whose file holds the title's data as `TITLE`. The title's words and style are then written into the page, and that script with all it needs,
 * so that the title stands with its drawn background in the page's first bytes, before anything else is asked for.
 *
 * `npx roamwright build` makes a world's pages with it, and `stage-pages.mjs` those of the engine's own examples.
 * @module
 */
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { titleText } from '../runtime/loading/lay-title.js';
import { mapPictureSet } from '../runtime/pages/html-text.js';
import { HAS_TAB_ICON, tabIconLink } from '../runtime/pages/tab-icon.js';
import { compactShaders } from './browser-scripts.mjs';
import { precompressAssets } from './precompress.mjs';

const IMPORT_MAP = /\s*<script type="importmap">([\s\S]*?)<\/script>/,
  MODULE_SCRIPT = /<script type="module"(?: src="([^"]+)")?>([\s\S]*?)<\/script>/,
  TITLE_SCRIPT = /<script type="module" data-title="([^"]+)">([\s\S]*?)<\/script>/,
  PLAIN_HEADING = /\s*<noscript>\s*<h1>[\s\S]*?<\/h1>\s*<\/noscript>/, // which the title's own name takes the place of
  COMMENTS = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm,
  STYLESHEET = /(<link rel="stylesheet" href=")(\.[^"]+)"/g,
  NAMED_FILE = /\s(?:src|href)="(?![a-z]+:|\/|#)([^"?#]+)["?#]/g, // what a page names beside it: a picture, an icon
  PAGE_LINK = /(<a\s[^>]*?\bhref=")(?![a-z]+:|\/|#)([^"?#]+\.html)/g,
  TITLE_PICTURE = /(\ssrc(?:set)?=")(\.[^"]+)"/g, // the pictures in a title's own markup, one or a list of them
  WORKER = /\bnew URL\(\s*(['"])(\.[^'"]+\.js)\1,\s*import\.meta\.url/g,
  SHADER_MARK = '/* glsl */',
  ELSEWHERE = /^(?:data|https?):/,
  PICTURES = Object.fromEntries(['png', 'jpg', 'webp', 'svg', 'woff2'].map(kind => [`.${kind}`, 'file'])), // what a style sheet names
  OPENING = readFileSync(new URL('./page-opening.html', import.meta.url), 'utf8').trim();

const isNoPackage = file => !/(?:^|\/)node_modules\//.test(file);
const slashes = file => file.split(path.sep).join('/');
const nameOf = file => path.basename(file, path.extname(file));
// a page in a folder of its own (`harbour/index.html`) goes by the folder's name
const entryOf = file =>
  path.basename(file) === 'index.html' && path.dirname(file) !== '.' ? path.basename(path.dirname(file)) : nameOf(file);
// and two workers of one name (`harbour/worker.js`, `island/worker.js`) by their folders' names too
const workerName = (file, workers) =>
  workers.some(other => other !== file && nameOf(other) === nameOf(file))
    ? `${path.basename(path.dirname(file))}-${nameOf(file)}`
    : nameOf(file);
const styleOf = file => `style-${nameOf(file)}`; // a page and its style sheet may share a name

// A page as an entry of the bundle: its module scripts, and the import map by which every module below them is named.
function readPage(root, file) {
  const html = readFileSync(path.join(root, file), 'utf8'),
    folder = path.join(root, path.dirname(file)),
    [, src, inline] = html.match(MODULE_SCRIPT) ?? [],
    names = Object.entries(JSON.parse(html.match(IMPORT_MAP)?.[1] ?? '{}').imports ?? {}),
    styles = Array.from(html.matchAll(STYLESHEET), ([, , href]) => path.join(folder, href));
  return {
    file,
    html,
    folder,
    styles,
    script: src ? `import ${JSON.stringify(src)};` : inline,
    names: names.map(([k, to]) => [k, path.join(folder, to)]),
  };
}

// A package that a page names beside itself, but that is installed in a folder further up, as npm does with one that several share.
function installed(file) {
  const [, folder, name] = file.match(/^(.*)\/node_modules\/(.+?)$/) ?? [];
  for (let up = folder; up && !existsSync(file) && up !== path.dirname(up); up = path.dirname(up)) {
    const found = path.join(up, 'node_modules', name);
    if (existsSync(found)) return found;
  }
  return file;
}

// Finds modules as the browser does by the pages' import map. In the bundle a worker's names are written out too, so what fetches
// a worker's modules to write them out (`workerImports`) has nothing to do there.
const browserImports = ({ root, pages, isOwn }, workers) => ({
  name: 'browser-imports',
  setup(build) {
    const names = new Map(pages.flatMap(page => page.names));
    const fileOf = (name, folder) => {
      if (/^[./]/.test(name)) return path.resolve(folder, name);
      if (names.has(name)) return installed(names.get(name));
      const under = [...names.keys()].filter(key => key.endsWith('/') && name.startsWith(key)).sort((a, b) => b.length - a.length)[0];
      return under && installed(path.join(names.get(under), name.slice(under.length)));
    };
    build.onResolve({ filter: /^page:/ }, ({ path: name }) => ({ path: name.slice(5), namespace: 'page' }));
    build.onLoad({ filter: /.*/, namespace: 'page' }, ({ path: file }) => {
      const { script, folder } = pages.find(page => page.file === file);
      return { contents: script, resolveDir: folder };
    });
    build.onResolve({ filter: /.*/ }, ({ path: name, resolveDir }) => {
      if (ELSEWHERE.test(name)) return { path: name, external: true };
      const file = fileOf(name, resolveDir);
      if (!file || !existsSync(file)) return { errors: [{ text: `${name} is not there` }] };
      // a package's module is there for what it exports alone: one whose exports nobody uses is left out
      return { path: file, sideEffects: isOwn(slashes(path.relative(root, file))) };
    });
    // a module that starts a worker asks for it by the name that it has among all of them
    const renamed = workers.filter(file => workerName(file, workers) !== nameOf(file));
    if (renamed.length)
      build.onLoad({ filter: /\.m?js$/ }, ({ path: file }) => {
        const contents = readFileSync(file, 'utf8'),
          named = contents.replace(WORKER, (all, quote, name) => {
            const worker = path.resolve(path.dirname(file), name);
            return renamed.includes(worker) ? all.replace(name, `./${workerName(worker, workers)}.js`) : all;
          });
        return named === contents ? null : { contents: named, resolveDir: path.dirname(file) };
      });
    build.onLoad({ filter: /\/runtime\/workers\/worker-imports\.js$/ }, () => ({
      contents: 'export const workerImports = async entry => String(entry);',
    }));
  },
});

// A page's title as it stands in the page: its words and its style, and the script that draws behind them, in one piece without the words.
const FOUND_TITLE = 'export const layTitle = (_, doc = document) => doc.querySelector(".tt-page");';
async function writtenTitle({ root, page, isOwn }) {
  const [, name, script] = page.html.match(TITLE_SCRIPT) ?? [];
  if (!name) return null;
  const file = path.join(page.folder, name),
    { TITLE } = await import(`${pathToFileURL(file)}?${statSync(file).mtimeMs}`);
  if (!TITLE?.name) throw new Error(`${page.file}: ${name} has no TITLE with a name`);
  const { html, icon, styles } = titleText(TITLE),
    found = {
      name: 'found-title',
      setup: build => build.onLoad({ filter: /\/runtime\/loading\/lay-title\.js$/ }, () => ({ contents: FOUND_TITLE })),
    },
    made = await esbuild.build({
      entryPoints: [`page:${page.file}`],
      plugins: [found, browserImports({ root, pages: [{ ...page, script }], isOwn }, [])],
      ...{ bundle: true, format: 'iife', target: 'es2022', minify: true, write: false, logLevel: 'silent' },
    });
  const sheets = styles
    .filter(([, css]) => css)
    .map(([id, css]) => `<style id="${id}">${esbuild.transformSync(css, { loader: 'css', minify: true }).code.trim()}</style>`);
  if (!HAS_TAB_ICON.test(page.html)) sheets.push(tabIconLink(icon));
  return { head: sheets.join('\n'), body: `${html}<script>${made.outputFiles[0].text.trim()}</script>` };
}

// Every file that is asked for by its name, each once: a page's script, a worker, a style sheet.
function entriesOf(pages, workers) {
  const entries = {};
  for (const [name, file] of [
    ...pages.filter(page => page.script).map(page => [entryOf(page.file), `page:${page.file}`]),
    ...workers.map(file => [workerName(file, workers), file]),
    ...pages.flatMap(page => page.styles).map(file => [styleOf(file), file]),
  ]) {
    if (entries[name] && entries[name] !== file) throw new Error(`${entries[name]} and ${file} would both be called ${name}: rename one`);
    entries[name] = file;
  }
  return entries;
}

const bundle = ({ root, pages, isOwn, banner }, workers) =>
  esbuild.build({
    entryPoints: entriesOf(pages, workers),
    plugins: [browserImports({ root, pages, isOwn }, workers)],
    define: { 'import.meta.resolve': 'String' },
    absWorkingDir: root,
    outdir: root,
    chunkNames: '[name]-[hash]',
    assetNames: '[name]-[hash]',
    loader: PICTURES,
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    legalComments: 'eof',
    ...(banner && { banner: { js: `/*! ${banner} */` } }),
    write: false,
    metafile: true,
    logLevel: 'silent',
  });

// The workers that the bundled modules start: each is an entry of its own, beside the pages' in one folder, so `new URL('./its-name.js',
// import.meta.url)` finds it from whichever file that line has gone into.
function workersOf(root, inputs) {
  const workers = new Set();
  for (const file of inputs)
    for (const [, , name] of readFileSync(path.join(root, file), 'utf8').replace(COMMENTS, '').matchAll(WORKER))
      workers.add(path.resolve(root, path.dirname(file), name));
  return [...workers];
}

async function bundleWithWorkers(given) {
  for (let workers = []; ; ) {
    const made = await bundle(given, workers),
      files = Object.keys(made.metafile.inputs).filter(file => !file.startsWith('page:')),
      found = workersOf(
        given.root,
        files.filter(file => file.endsWith('js')),
      );
    if (found.length === workers.length) return { made, files };
    workers = found;
  }
}

// Every file a page's script needs before it can begin, itself last: asked for at once, not one after another as each names the next.
function neededBy(outputs, entry, needed = new Set()) {
  for (const { path: file, kind } of outputs[entry].imports)
    if (kind === 'import-statement' && !needed.has(file)) neededBy(outputs, file, needed);
  return needed.add(entry);
}

// Shaders are text to a minifier, which leaves them as they were written.
function withSmallShaders(outputs) {
  const shaders = Object.fromEntries(
    outputs
      .filter(({ path: file, text }) => file.endsWith('.js') && text.includes(SHADER_MARK))
      .map(({ path: file, text }) => [file, text]),
  );
  let small = {};
  try {
    small = compactShaders(shaders);
  } catch (error) {
    const why = error.stderr?.toString().trim().split('\n').at(-1) || error.message.split('\n')[0];
    console.warn(`make-pages: the shaders stay as they are written, with their comments: ${why}`);
  }
  return outputs.map(({ path: file, contents }) => [path.basename(file), small[file] ?? contents]);
}

// Markup without comments and indentation, where no text is laid out by its spaces.
const tightened = html =>
  /<(?:pre|textarea)\b/.test(html)
    ? html
    : html
        .replace(/<!--(?!\[)[\s\S]*?-->/g, '')
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .join('\n') + '\n';

// A page's links to other pages of the site, where one of the two stands elsewhere than its source.
const linked = ({ file, html, place }, places) =>
  html.replace(PAGE_LINK, (all, before, name) => {
    const to = places.get(path.posix.join(path.posix.dirname(file), name));
    return to ? `${before}${path.posix.relative(path.posix.dirname(place), to)}` : all;
  });

// The pictures that a page's title shows, by the names they are written with, each to go by one that changes with what it shows: with the
// scripts it is kept for a year.
function picturesOf(root, { file, title }) {
  const pictures = new Map();
  for (const [, , set] of title?.body.matchAll(TITLE_PICTURE) ?? [])
    mapPictureSet(set, name => {
      const bytes = readFileSync(path.join(root, path.dirname(file), name)),
        mark = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
      pictures.set(name, { name: `${nameOf(name)}-${mark}${path.extname(name)}`, bytes });
      return name;
    });
  return pictures;
}

function pageOnSite({ file, place, html, title, pictures }, { folder, outputs, opening }) {
  const to = `${path.posix.relative(path.posix.dirname(place), folder)}/`,
    opened = () => {
      const files = [...neededBy(outputs, `${entryOf(file)}.js`)];
      return [
        opening,
        ...files.slice(0, -1).map(name => `<link rel="modulepreload" href="${to}${name}" />`),
        `<script type="module" src="${to}${files.at(-1)}"></script>`,
      ]
        .filter(Boolean)
        .join('\n');
    };
  return tightened(
    html
      .replace(IMPORT_MAP, '')
      .replace('</head>', () => (title ? `${title.head}\n</head>` : '</head>'))
      .replace(TITLE_SCRIPT, () =>
        title.body.replace(TITLE_PICTURE, (_, before, set) => `${before}${mapPictureSet(set, name => to + pictures.get(name).name)}"`),
      )
      .replace(title ? PLAIN_HEADING : '', '')
      .replace(STYLESHEET, (all, before, href) => `${before}${to}${styleOf(href)}.css"`)
      .replace(MODULE_SCRIPT, opened),
  );
}

/**
 * Makes the pages.
 *
 * @param {object} o
 * @param {string} o.root The folder the pages stand in, their packages installed.
 * @param {string[]} o.pages The pages, by their paths in it.
 * @param {string} o.site The folder to fill. A page keeps its path there, unless `placeOf` says another.
 * @param {(file: string) => string} [o.placeOf] Where a page stands on the site, by its path in `root`: by default at the same path. The
 *   links of the pages to one another follow.
 * @param {(file: string) => boolean} [o.isOwn] Whether a module, by its path in `root`, runs for more than what it exports, as a world's own
 *   may: by default each that lies in no package.
 * @param {string} [o.banner=''] A comment that every script begins with: whose it is, and where its licence lies.
 * @param {string} [o.opening] The markup that stands in a page before its script and says that it opens; empty for none.
 * @param {boolean} [o.compress=true] Whether each file gets its `.br` and `.gz` beside it, for a server that sends them.
 * @returns {Promise<{ folder: string, files: string[], used: string[], first: Map<string, string[]> }>} The folder of what the pages load,
 *   named by its contents, what is in it, the sources it was made from, and the scripts each page needs before it can begin.
 */
export async function makePages({
  root,
  pages: names,
  site,
  placeOf = file => file,
  isOwn = isNoPackage,
  banner = '',
  opening = OPENING,
  compress = true,
}) {
  root = realpathSync(root); // as esbuild tells its files
  const pages = names.map(file => ({ ...readPage(root, file), place: placeOf(file) })),
    places = new Map(pages.map(page => [page.file, page.place]));
  for (const page of pages) page.title = await writtenTitle({ root, page, isOwn });
  const { made, files } = await bundleWithWorkers({ root, pages, isOwn, banner }),
    contents = withSmallShaders(made.outputFiles).sort(([a], [b]) => (a < b ? -1 : 1)),
    hash = createHash('sha256'),
    { outputs } = made.metafile;
  for (const [name, bytes] of contents) hash.update(name).update(bytes);
  for (const page of pages) page.pictures = picturesOf(root, page);
  for (const { name, bytes } of pages.flatMap(({ pictures }) => [...pictures.values()])) hash.update(name).update(bytes);
  const folder = `made-${hash.digest('hex').slice(0, 12)}`;
  mkdirSync(path.join(site, folder), { recursive: true });
  for (const [name, bytes] of contents) writeFileSync(path.join(site, folder, name), bytes);
  for (const { name, bytes } of pages.flatMap(({ pictures }) => [...pictures.values()]))
    writeFileSync(path.join(site, folder, name), bytes);
  for (const page of pages) {
    const from = path.posix.dirname(page.file),
      stands = path.posix.dirname(page.place);
    mkdirSync(path.join(site, stands), { recursive: true });
    writeFileSync(path.join(site, page.place), pageOnSite({ ...page, html: linked(page, places) }, { folder, outputs, opening }));
    for (const [, name] of page.html.matchAll(NAMED_FILE)) {
      const file = path.posix.join(from, name),
        isMade = /\.(?:m?js|css|html)$/.test(file) || file.startsWith('..');
      if (!isMade && statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile())
        cpSync(path.join(root, file), path.join(site, stands, name));
    }
  }
  if (compress) await precompressAssets(site, name => name.startsWith(`${folder}/`) || [...places.values()].includes(name));
  const first = page => (page.script ? [...neededBy(outputs, `${entryOf(page.file)}.js`)] : []);
  const shown = pages.flatMap(({ pictures }) => [...pictures.values()].map(({ name }) => name));
  return {
    folder,
    files: [...contents.map(([name]) => name), ...shown],
    used: files,
    first: new Map(pages.map(page => [page.file, first(page)])),
  };
}

/**
 * Copies the licence of every package that went into the pages.
 *
 * @param {string} root The folder the packages are installed in.
 * @param {string} site
 * @param {string[]} used The sources the pages were made from ({@link makePages}).
 */
export function copyLicences(root, site, used) {
  const packages = new Set(used.map(file => file.match(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean));
  for (const name of packages) {
    const licence = path.join(root, 'node_modules', name, 'LICENSE');
    if (existsSync(licence)) cpSync(licence, path.join(site, 'licenses', `${name.replace('/', '-')}.txt`));
  }
}
