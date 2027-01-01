// Which browser-test pages a change can reach. Each page's files are followed through its static and dynamic imports,
// `new URL('…', import.meta.url)` workers and the import map's `roamwright/` prefix, read from the source text. A page
// runs when it reaches a changed file. Everything runs when the harness itself changed, or when a changed file that pages
// load at run time is reached by no page (it may be loaded by a computed path the reading cannot follow).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/** Files whose change runs every page: the harness, its server and the dependencies every page loads. */
const RUN_ALL = new Set([
  'test/browser.mjs',
  'test/browser-reach.mjs',
  'test/kept-quality.mjs',
  'test/page-edges.mjs',
  'scripts/serve.py',
  'package.json',
  'package-lock.json',
]);
/** Files a page can load at run time; a change elsewhere (unit tests, tools, docs) is no page's business. */
const LOADED =
  /^(index\.(js|html)|docs\/[^/]+\.jpg|(geometry|rendering|runtime|math|motion|examples)\/.+|test\/(?!.*\.test\.)[^/]+\.(js|html|css))$/;
const SPECIFIER = /\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(?\s*['"`]([^'"`]+)['"`]|new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url/g;
const MODULE_SRC = /\b(?:src|data-title)=["']([^"']+)["']/g; // module scripts, and the landing page's pictures

/**
 * The repository-relative files a page reaches.
 *
 * @param {string} root Repository root.
 * @param {string} page Repository-relative page, e.g. `examples/scenes.html`.
 * @returns {Set<string>} Reached files, the page included.
 */
export function pageReach(root, page) {
  const seen = new Set();
  const stack = [page];
  // stage-pages.mjs imports place descriptions beside the world when writing its index.
  if (page.endsWith('/index.html') && existsSync(join(root, dirname(page), 'world.js'))) {
    stack.push(join(dirname(page), 'pages.js'));
  }
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file) || !existsSync(join(root, file))) continue;
    seen.add(file);
    const text = readFileSync(join(root, file), 'utf8');
    const found = [...text.matchAll(SPECIFIER)].map(m => m[1] ?? m[2] ?? m[3]);
    if (file.endsWith('.html')) found.push(...[...text.matchAll(MODULE_SRC)].map(m => m[1]));
    for (const specifier of found) {
      const target = resolveSpecifier(root, file, specifier);
      if (target) stack.push(target);
    }
  }
  return seen;
}

function resolveSpecifier(root, from, specifier) {
  const bare = specifier.split(/[?#]/)[0];
  let path;
  if (bare === 'roamwright') path = join(root, 'index.js');
  else if (bare.startsWith('roamwright/')) path = join(root, bare.slice('roamwright/'.length));
  else if (bare.startsWith('./') || bare.startsWith('../')) path = resolve(root, dirname(from), bare);
  else return null; // three and other bare packages: package-lock.json stands for them
  const file = relative(root, path);
  return file.startsWith('..') ? null : file;
}

/**
 * Files changed since `since` (its merge base with HEAD), uncommitted and untracked changes included.
 *
 * @param {string} root Repository root.
 * @param {string} since A git revision.
 * @returns {string[]} Repository-relative paths.
 */
export function changedSince(root, since) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  const base = git('merge-base', since, 'HEAD')[0];
  return [...new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')])];
}

/**
 * The changed files a run is given: `BROWSER_TEST_CHANGED` (a space-separated list read where git is, for a copy of the
 * checkout that has no git, as `tools/remote-make.sh` makes), else the files changed since `BROWSER_TEST_SINCE`, else null.
 *
 * @param {string} root Repository root.
 * @param {Record<string, string | undefined>} env The environment the run was given.
 * @returns {string[] | null} Repository-relative paths, or null to run every page.
 */
export function changedFiles(root, env) {
  if (env.BROWSER_TEST_CHANGED !== undefined) return env.BROWSER_TEST_CHANGED.split(/\s+/).filter(Boolean);
  return env.BROWSER_TEST_SINCE ? changedSince(root, env.BROWSER_TEST_SINCE) : null;
}

/**
 * The pages to run for a change.
 *
 * @param {string} root Repository root.
 * @param {string[]} pages Repository-relative pages.
 * @param {string[] | null} changed Changed files, or null to run every page.
 * @returns {{ pages: string[], why: string }} The pages to run, and why.
 */
export function pagesToRun(root, pages, changed) {
  if (!changed) return { pages, why: 'every page (no base named)' };
  const all = changed.find(file => RUN_ALL.has(file));
  if (all) return { pages, why: `every page (${all} changed)` };
  const loaded = changed.filter(file => LOADED.test(file));
  if (!loaded.length) return { pages: [], why: 'no file a page loads changed' };
  const reach = new Map(pages.map(page => [page, pageReach(root, page)]));
  const unreached = loaded.find(file => ![...reach.values()].some(files => files.has(file)));
  if (unreached) return { pages, why: `every page (${unreached} is reached by no page's imports)` };
  const chosen = pages.filter(page => loaded.some(file => reach.get(page).has(file)));
  return { pages: chosen, why: `${chosen.length} of ${pages.length} pages reach the ${loaded.length} changed file(s)` };
}
