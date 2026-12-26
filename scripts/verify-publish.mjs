// Verifies that built and published static artifacts are minified, shader-compacted, free of
// unbundled bare imports or sourcemaps, and restricted to the world's allowed publish allowlist.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join, relative } from 'node:path';
import * as three from 'three';
import { missingParts } from './lasting-parts.mjs';
import { walkFiles } from './module-graph.mjs';
import { verifyAssetEncodings } from './precompress.mjs';
import { assertPagesFound, PAGE_DATES } from './sitemap.mjs';

/**
 * Verifies a JS file is non-empty, has no uncompacted `/* glsl *\/` markers, source maps,
 * unstripped comments (other than `/* Three.js r<rev> *\/`), or unbundled bare ESM imports.
 *
 * @param {string} filePath Path to the JavaScript file.
 * @param {object} options
 * @param {(source: string, opts: object) => object} options.parse ESTree parser (e.g. `acorn.parse`).
 * @param {'module'|'script'} [options.sourceType='module']
 * @returns {object} Parsed program for checks that also inspect its imports or exports.
 */
export function assertJsMinified(filePath, { parse, sourceType = 'module' }) {
  const code = readFileSync(filePath, 'utf8');
  if (!code.trim()) throw new Error(`${filePath}: empty JavaScript bundle`);
  if (code.includes('/* glsl */')) throw new Error(`${filePath}: contains uncompacted /* glsl */ shader literal`);
  if (code.includes('sourceMappingURL=')) throw new Error(`${filePath}: contains source map reference`);
  const comments = [];
  const ast = parse(code, { ecmaVersion: 'latest', sourceType, onComment: comments });
  const unexpected = comments.filter(c => !/^ Three\.js r\d+ $/.test(c.value));
  if (unexpected.length > 0) {
    throw new Error(`${filePath}: contains ${unexpected.length} unstripped JS comment(s)`);
  }
  if (sourceType === 'module') {
    for (const node of ast.body) {
      const spec = node.source?.value;
      // `~…` is a word of the page's import map (lasting-parts.mjs)
      if (typeof spec === 'string' && !/^(?:\.{1,2}\/|~)/.test(spec)) {
        throw new Error(`${filePath}: contains unbundled module import '${spec}'`);
      }
    }
  }
  return ast;
}

/**
 * Verifies a CSS file is non-empty, stripped of comments, and minified onto a single line.
 *
 * @param {string} filePath
 */
export function assertCssMinified(filePath) {
  const css = readFileSync(filePath, 'utf8');
  if (!css.trim()) throw new Error(`${filePath}: empty stylesheet`);
  if (css.includes('/*')) throw new Error(`${filePath}: contains unstripped CSS comment`);
  if (css.trim().includes('\n')) throw new Error(`${filePath}: stylesheet is not minified onto a single line`);
}

/**
 * Verifies a JSON file is valid compact single-line JSON and returns the parsed value.
 *
 * @param {string} filePath
 * @returns {any}
 */
export function assertJsonCompact(filePath) {
  const text = readFileSync(filePath, 'utf8').trim();
  const parsed = JSON.parse(text);
  if (text.includes('\n') || JSON.stringify(parsed) !== text) {
    throw new Error(`${filePath}: JSON is not compact single-line output`);
  }
  return parsed;
}

/**
 * Verifies an HTML file has no HTML comments and no leading indentation on any line.
 *
 * @param {string} filePath
 */
export function assertHtmlTightened(filePath) {
  const html = readFileSync(filePath, 'utf8');
  if (/<!--(?!\[)[\s\S]*?-->/.test(html)) throw new Error(`${filePath}: contains unstripped HTML comment`);
  for (const line of html.split('\n')) {
    if (/^[ \t]+/.test(line)) throw new Error(`${filePath}: HTML has unstripped leading indentation`);
  }
}

// The URL is immutable across releases, so verify it against the bytes about to be served.
function assertThreeSubset(file, parse) {
  const bytes = readFileSync(file);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  if (basename(file) !== `three-${hash}.min.js`) throw new Error(`${file}: Three.js content hash mismatch`);
  const { body } = assertJsMinified(file, { parse });
  const names = new Set();
  for (const node of body) {
    if (node.source) throw new Error(`${file}: Three.js vendor must be self-contained`);
    if (node.type !== 'ExportNamedDeclaration') continue;
    for (const specifier of node.specifiers) names.add(specifier.exported.name);
    if (node.declaration?.id) names.add(node.declaration.id.name);
    for (const item of node.declaration?.declarations ?? []) names.add(item.id.name);
  }
  if (Object.keys(three).every(name => names.has(name))) throw new Error(`${file}: contains the whole Three.js API`);
}

// Old builds can still use their original vendor. Every URL in the current app must use this build's cut.
function checkThreeReferences(file, expected) {
  const source = readFileSync(file, 'utf8');
  for (const [name] of source.matchAll(/\bthree(?:\.module|-[\da-f]+)\.min\.js\b/g)) {
    if (name !== expected) throw new Error(`${file}: loads ${name}, expected ${expected}`);
  }
}

/**
 * Verifies a local build (`app/`, `index.html`, `vendor/`).
 *
 * @param {string} appDir
 * @param {string} indexHtml
 * @param {string} vendorDir
 * @param {object} options
 * @param {(source: string, opts: object) => object} options.parse ESTree parser.
 * @param {string[]} [options.requiredEntries=['main.js', 'worker.js']]
 */
export function verifyAppBuild(appDir, indexHtml, vendorDir, { parse, requiredEntries = ['main.js', 'worker.js'] }) {
  assertHtmlTightened(indexHtml);
  assertCssMinified(join(appDir, 'app.css'));
  const { threeFile } = JSON.parse(readFileSync(join(appDir, 'roamwright.json'), 'utf8'));
  if (!/^three-[0-9a-f]{16}\.min\.js$/.test(threeFile)) throw new Error(`${appDir}: invalid Three.js module filename`);
  assertThreeSubset(join(vendorDir, 'three', threeFile), parse);
  const appFiles = readdirSync(appDir);
  const jsFiles = appFiles.filter(name => name.endsWith('.js'));
  for (const req of requiredEntries) {
    if (!jsFiles.includes(req)) throw new Error(`${appDir}: missing ${requiredEntries.join(' or ')}`);
  }
  for (const name of appFiles) {
    if (name.endsWith('.map')) throw new Error(`${appDir}/${name}: unexpected sourcemap`);
    if (name.endsWith('.js')) {
      checkThreeReferences(join(appDir, name), threeFile);
      assertJsMinified(join(appDir, name), { parse });
    }
  }
  const threeBundle = join(vendorDir, 'three/three.module.min.js');
  if (!existsSync(threeBundle)) throw new Error(`missing ${threeBundle}`);
  assertJsMinified(threeBundle, { parse, sourceType: 'module' });
  for (const file of walkFiles(join(vendorDir, 'roamwright')).filter(f => f.endsWith('.js'))) {
    checkThreeReferences(file, threeFile);
    assertJsMinified(file, { parse });
  }
}

/** The words of a page's import map, each with the file it stands for, under the site at `base`. */
function wordsOfPage(file, base) {
  const map = readFileSync(file, 'utf8').match(/<script type="importmap">([^<]*)<\/script>/)?.[1];
  const words = Object.entries(map ? JSON.parse(map).imports : {});
  return Object.fromEntries(words.map(([word, address]) => [word, address.replace(base, '')]));
}

/**
 * Verifies a publish-only site directory (and optional Vercel prebuilt output wrapper).
 *
 * @param {string} siteRoot Root of the static site (containing `index.html`, `404.html`, `robots.txt`, and `<siteSubdir>/`).
 * @param {object} options
 * @param {RegExp} options.allowedSiteFile Allowlist regex matching permitted relative paths inside `siteRoot`.
 * @param {string} options.siteSubdir Subdirectory name inside `siteRoot` (e.g. `'world'`).
 * @param {string | number} options.revision Expected Three.js `REVISION`.
 * @param {(source: string, opts: object) => object} options.parse ESTree parser.
 * @param {string | null} [options.vercelOutputDir=null] Optional prebuilt Vercel `.vercel/output` directory.
 * @param {(path: string) => boolean} [options.precompressed] Selects assets that must have a valid .br copy.
 * @returns {{ fileCount: number, build: string }}
 */
export function verifyPublishedSite(siteRoot, { allowedSiteFile, siteSubdir, revision, parse, vercelOutputDir = null, precompressed }) {
  if (vercelOutputDir) {
    const allowedTop = new Set(['config.json', 'builds.json', 'diagnostics', 'static']);
    for (const entry of readdirSync(vercelOutputDir)) {
      if (!allowedTop.has(entry)) {
        throw new Error(
          `${vercelOutputDir}: unexpected entry '${entry}' in prebuilt Vercel output (only static site assets may be deployed)`,
        );
      }
    }
    const config = JSON.parse(readFileSync(join(vercelOutputDir, 'config.json'), 'utf8'));
    if (typeof config.version !== 'number') throw new Error(`${vercelOutputDir}/config.json: invalid Vercel output config`);
  }

  const allFiles = walkFiles(siteRoot);
  if (!allFiles.length) throw new Error(`${siteRoot}: site directory is empty`);
  const sourceFiles = new Set(allFiles);

  for (const full of allFiles) {
    const rel = relative(siteRoot, full).split('\\').join('/');
    const source = precompressed && rel.endsWith('.br') && full.slice(0, -3);
    if (source && sourceFiles.has(source) && precompressed(rel.slice(0, -3))) continue;
    if (!allowedSiteFile.test(rel)) {
      throw new Error(`${siteRoot}: non-publish file '${rel}' is not allowed in the deployed site`);
    }
    if (extname(rel) === '.map') throw new Error(`${siteRoot}: sourcemap '${rel}' is not allowed`);
    if (precompressed?.(rel)) verifyAssetEncodings(full);
  }

  const sub = join(siteRoot, siteSubdir);
  const version = assertJsonCompact(join(sub, 'version.json'));
  assertJsonCompact(join(sub, 'manifest.webmanifest'));
  assertJsMinified(join(sub, 'sw.js'), { parse, sourceType: 'script' });
  const threeDir = `three-r${revision}/`;
  if (!version.three?.startsWith(threeDir) || !/^three-[0-9a-f]{16}\.min\.js$/.test(version.three.slice(threeDir.length))) {
    throw new Error(`${sub}/version.json: missing content-addressed Three.js module`);
  }
  const currentThree = basename(version.three);
  assertThreeSubset(join(sub, version.three), parse);
  checkThreeReferences(join(sub, 'sw.js'), currentThree);

  // The builds share their folders. Where the site keeps earlier ones, its list says which files are the current one's.
  const history = existsSync(join(sub, 'builds.json')) ? assertJsonCompact(join(sub, 'builds.json')).builds : [];
  const ofBuild = history.find(build => build.hash === version.build)?.files; // none: all there is
  const there = new Set(allFiles.map(file => relative(sub, file).split('\\').join('/')));
  for (const build of history)
    for (const file of build.files ?? []) if (!there.has(file)) throw new Error(`${sub}: ${file} of the build ${build.hash} is not there`);
  const own = new Set(ofBuild ?? there);
  const scripts = new Map();
  for (const file of allFiles) {
    if (precompressed && file.endsWith('.br')) continue;
    if (file.endsWith('.html')) checkThreeReferences(file, currentThree);
    // Old tabs still need their parts, engine and vendor. What they share belongs to the current build too.
    const path = relative(sub, file).split('\\').join('/');
    if (/^(?:parts|roamwright)\//.test(path) && own.has(path)) {
      if (path.endsWith('.css')) assertCssMinified(file);
      else {
        checkThreeReferences(file, currentThree);
        assertJsMinified(file, { parse });
        scripts.set(path, readFileSync(file, 'utf8'));
      }
    }
    if (/^three-r\d+\/three(?:\.module|-[0-9a-f]{16})\.min\.js$/.test(path)) {
      if (path !== version.three) assertJsMinified(file, { parse });
      else scripts.set(path, '');
    }
  }
  if (![...scripts.keys()].some(path => path.startsWith('parts/main-')))
    throw new Error(`${siteRoot}: missing the page's own script in parts/`);
  const missing = missingParts(scripts, wordsOfPage(join(sub, 'index.html'), `/${siteSubdir}/`));
  if (missing.length) throw new Error(`${siteRoot}: the build asks for what is not there: ${missing.slice(0, 5).join('; ')}`);

  const sitemap = readFileSync(join(sub, 'sitemap.xml'), 'utf8').trim();
  if (sitemap.includes('\n')) throw new Error(`${siteRoot}/${siteSubdir}/sitemap.xml: XML is not compacted`);
  assertPagesFound(sub);
  assertJsonCompact(join(sub, PAGE_DATES));

  for (const htmlFile of [join(siteRoot, 'index.html'), join(siteRoot, '404.html'), join(sub, 'index.html')]) {
    assertHtmlTightened(htmlFile);
  }

  return { fileCount: allFiles.length, build: version.build };
}
