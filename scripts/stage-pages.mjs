// Lays out the public site of the examples: the pages, their pictures, and everything they load bundled into one folder named by its
// contents. A publish can so never mix with what a browser has kept of the one before: a page asks for its own version's files, whole.
// A page that imports what is not there stops the build with that import's name.
// Then every page there, the API reference's too, is given what a search engine and a shared link read (`public-pages.mjs`).
//   node scripts/stage-pages.mjs <site>
import * as esbuild from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkFiles } from './module-graph.mjs';
import { describeSite } from './public-pages.mjs';
import { fetchPageDates } from './sitemap.mjs';

const PACKAGES = 'node_modules/',
  IMPORT_MAP = /\s*<script type="importmap">([\s\S]*?)<\/script>/,
  MODULE_SCRIPT = /<script type="module"(?: src="([^"]+)")?>([\s\S]*?)<\/script>/,
  COMMENTS = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm,
  STYLESHEET = /(<link rel="stylesheet" href=")(\.[^"]+)"/g,
  WORKER = /\bnew URL\(\s*'(\.[^']+\.js)',\s*import\.meta\.url/g,
  OPENING = readFileSync(new URL('./page-opening.html', import.meta.url), 'utf8').trim();

const nameOf = file => path.basename(file, path.extname(file));
// a page in a folder of its own (`examples/small-place/index.html`) goes by the folder's name
const entryOf = file => (/^examples\/.+\/index\.html$/.test(file) ? path.basename(path.dirname(file)) : nameOf(file));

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

// Finds modules as the browser does by the pages' import map. In the bundle a worker's names are written out too, so what fetches
// a worker's modules to write them out (`workerImports`) has nothing to do there.
const browserImports = (root, pages) => ({
  name: 'browser-imports',
  setup(build) {
    const names = new Map(pages.flatMap(page => page.names));
    const fileOf = (name, folder) => {
      if (/^[./]/.test(name)) return path.resolve(folder, name);
      if (names.has(name)) return names.get(name);
      const under = [...names.keys()].filter(key => key.endsWith('/') && name.startsWith(key)).sort((a, b) => b.length - a.length)[0];
      return under && path.join(names.get(under), name.slice(under.length));
    };
    build.onResolve({ filter: /^page:/ }, ({ path: name }) => ({ path: name.slice(5), namespace: 'page' }));
    build.onLoad({ filter: /.*/, namespace: 'page' }, ({ path: file }) => {
      const { script, folder } = pages.find(page => page.file === file);
      return { contents: script, resolveDir: folder };
    });
    build.onResolve({ filter: /.*/ }, ({ path: name, resolveDir }) => {
      const file = fileOf(name, resolveDir);
      if (!file || !existsSync(file)) return { errors: [{ text: `${name} is not there` }] };
      // an engine's module is there for what it exports alone: one whose exports nobody uses is left out
      return { path: file, sideEffects: path.relative(root, file).startsWith('examples') };
    });
    build.onLoad({ filter: /\/runtime\/workers\/worker-imports\.js$/ }, () => ({ contents: 'export const workerImports = String;' }));
  },
});

const bundle = (root, pages, workers) =>
  esbuild.build({
    entryPoints: Object.fromEntries([
      ...pages.filter(page => page.script).map(page => [entryOf(page.file), `page:${page.file}`]),
      ...[...workers, ...pages.flatMap(page => page.styles)].map(file => [nameOf(file), file]),
    ]),
    plugins: [browserImports(root, pages)],
    define: { 'import.meta.resolve': 'String' },
    absWorkingDir: root,
    outdir: root,
    chunkNames: '[name]-[hash]',
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    legalComments: 'eof',
    banner: { js: '/*! Roamwright, MIT licence: ../LICENSE. The packages in it: ../licenses/ */' },
    write: false,
    metafile: true,
    logLevel: 'silent',
  });

// The workers that the bundled modules start: each is an entry of its own, beside the pages' in one folder, so `new URL('./its-name.js',
// import.meta.url)` finds it from whichever file that line has gone into.
function workersOf(root, inputs) {
  const workers = new Set();
  for (const file of inputs)
    for (const [, name] of readFileSync(path.join(root, file), 'utf8').replace(COMMENTS, '').matchAll(WORKER))
      workers.add(path.resolve(root, path.dirname(file), name));
  return [...workers];
}

async function bundleWithWorkers(root, pages) {
  for (let workers = []; ; ) {
    const made = await bundle(root, pages, workers),
      files = Object.keys(made.metafile.inputs).filter(file => !file.startsWith('page:')),
      found = workersOf(root, files);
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

function pageOnSite({ file, html }, folder, outputs) {
  const to = `${path.posix.relative(path.posix.dirname(file), folder)}/`,
    opened = () => {
      const files = [...neededBy(outputs, `${entryOf(file)}.js`)];
      return [
        OPENING,
        ...files.slice(0, -1).map(name => `<link rel="modulepreload" href="${to}${name}" />`),
        `<script type="module" src="${to}${files.at(-1)}"></script>`,
      ].join('\n    ');
    };
  return html
    .replace(IMPORT_MAP, '')
    .replace(STYLESHEET, (all, before, href) => `${before}${to}${path.basename(href)}"`)
    .replace(MODULE_SCRIPT, opened);
}

/**
 * Lays the site out.
 *
 * @param {string} root The engine's folder, its packages installed.
 * @param {string} site The folder to fill.
 * @returns {Promise<{ folder: string, files: string[] }>} The folder of what the pages load, named by its contents, and what is in it.
 */
export async function stagePages(root, site) {
  root = realpathSync(root); // as esbuild tells its files
  const pages = [
      'index.html',
      ...walkFiles(path.join(root, 'examples'))
        .filter(file => file.endsWith('.html'))
        .map(file => path.relative(root, file).split(path.sep).join('/')),
    ].map(file => readPage(root, file)),
    { made, files } = await bundleWithWorkers(root, pages),
    outputs = made.outputFiles.map(({ path: file, contents }) => [path.basename(file), contents]).sort(([a], [b]) => (a < b ? -1 : 1)),
    hash = createHash('sha256');
  for (const [name, contents] of outputs) hash.update(name).update(contents);
  const folder = `made-${hash.digest('hex').slice(0, 12)}`;
  for (const name of ['docs', 'examples', folder]) mkdirSync(path.join(site, name), { recursive: true });
  for (const [name, contents] of outputs) writeFileSync(path.join(site, folder, name), contents);
  for (const page of pages) {
    mkdirSync(path.join(site, path.dirname(page.file)), { recursive: true });
    writeFileSync(path.join(site, page.file), pageOnSite(page, folder, made.metafile.outputs));
  }
  const copy = (from, to = from) => cpSync(path.join(root, from), path.join(site, to), { recursive: true });
  for (const name of ['LICENSE', 'licenses']) copy(name);
  const packages = new Set(files.filter(file => file.startsWith(PACKAGES)).map(file => file.split('/')[1]));
  for (const name of packages) copy(`${PACKAGES}${name}/LICENSE`, `licenses/${name}.txt`);
  for (const name of readdirSync(path.join(root, 'docs'))) if (name.endsWith('.jpg')) copy(`docs/${name}`); // the landing page's cards
  return { folder, files: outputs.map(([name]) => name) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const site = process.argv[2];
  if (!site) throw new Error('usage: node scripts/stage-pages.mjs <site>');
  const { folder, files } = await stagePages(process.cwd(), site);
  console.log(`stage-pages: ${files.length} files that the pages load, in ${folder}`);
  const { homepage } = JSON.parse(readFileSync('package.json', 'utf8'));
  const found = describeSite(site, { address: homepage, previous: await fetchPageDates(homepage) });
  console.log(`stage-pages: ${found} pages in ${homepage}sitemap.xml`);
}
