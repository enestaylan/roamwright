/**
 * Makes the page of a world to publish: `npx roamwright build` in its folder.
 *
 * Every page the world has (`index.html`, and those in folders of their own) goes into `site/` with all it loads, minified, its shaders
 * compacted, and with a Brotli copy beside (`make-pages.mjs`): what lies there is all that is uploaded. A page asks for its own
 * files by relative addresses, so the folder may lie anywhere on a server.
 *
 * A world whose page is put together from parts says so with a `src/manifest.yaml`, the style sheets, markup, workers and lands it is made
 * of. `build.py` makes that page into `index.html`, `app/` and `vendor/`, each land a part that is fetched when somebody goes there.
 * The two stay two: the first takes any page as it is and needs nothing told, the second must know the lands, workers and values beforehand to
 * lay out what each of them fetches, and weighs some 5 % more for a world of one place. docs/make-a-world.md says which is for what.
 *
 *   npx roamwright build                  into site/, or where `roamwright.yaml` says
 *   npx roamwright build --site <folder>  into that folder
 * @module
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles } from './module-graph.mjs';
import { worldSettings } from './world-settings.mjs';

const ENGINE = fileURLToPath(new URL('../', import.meta.url)),
  MANIFEST = 'src/manifest.yaml',
  KIB = 1024;

// A page put together from parts. Its size is told by build.py.
function buildFromParts(root) {
  const own = join(root, '.venv/bin/python'),
    python = process.env.PYTHON || (existsSync(own) ? own : 'python3'),
    { status, error } = spawnSync(python, [join(ENGINE, 'scripts/build.py')], { cwd: root, stdio: 'inherit' });
  if (error) throw new Error(`roamwright build: it needs Python 3.10 or newer (${error.message})`);
  return status ?? 1;
}

// The pages at the root and in the folders of the world, by their paths.
function pagesOf(root, site) {
  const beside = new RegExp(`(?:^|/)(?:\\.[^/]+|node_modules)/|^(?:${site}|docs|tests?|tools|scripts)/`);
  return walkFiles(root)
    .map(file => relative(root, file).split(sep).join('/'))
    .filter(file => file.endsWith('.html') && !beside.test(file));
}

const opened = (root, opening) =>
  opening === undefined
    ? {}
    : { opening: opening === false || opening === 'false' ? '' : readFileSync(join(root, opening), 'utf8').trim() };

/**
 * Builds a world.
 *
 * @param {string} root The world's folder.
 * @param {string[]} [args=[]] As the head of this module says.
 * @returns {Promise<number>} 0, or what the build ended with: a process's exit code.
 * @throws {Error} In one line, for a world without a page or a folder that is not the build's to empty.
 */
export async function buildWorld(root, args = []) {
  if (existsSync(join(root, MANIFEST))) return buildFromParts(root);
  const { build } = worldSettings(root),
    at = args.indexOf('--site'),
    site = at < 0 ? build.site : args[at + 1],
    out = join(root, site ?? ''),
    pages = pagesOf(root, site);
  if (!site || relative(root, out).startsWith('..') || !relative(root, out))
    throw new Error('roamwright build: name a folder within the world');
  if (!pages.length) throw new Error(`roamwright build: there is no page here: ${root} has no .html`);
  if (existsSync(out) && !existsSync(join(out, 'licenses/roamwright.txt')))
    throw new Error(`roamwright build: ${site}/ was not made by it, and it would be emptied: name another with --site`);
  const { copyLicences, makePages } = await import('./make-pages.mjs').catch(error => {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    throw new Error('roamwright build: it needs esbuild: npm install --save-dev esbuild');
  });
  rmSync(out, { recursive: true, force: true });
  const { folder, files, used, first } = await makePages({
    root,
    pages,
    site: out,
    banner: 'The licences of the packages in it: ../licenses/',
    ...opened(root, build.opening),
  });
  cpSync(join(ENGINE, 'LICENSE'), join(out, 'licenses/roamwright.txt'));
  cpSync(join(ENGINE, 'licenses'), join(out, 'licenses/roamwright'), { recursive: true });
  copyLicences(root, out, used);
  const sent = name => (existsSync(`${name}.br`) ? `${name}.br` : name), // a picture is packed as it is
    sizeOf = names => Math.round(names.reduce((sum, name) => sum + statSync(sent(join(out, folder, name))).size, 0) / KIB);
  for (const [page, scripts] of first) console.log(`${site}/${page}: ${sizeOf(scripts)} KiB before it begins, in ${scripts.length} files`);
  console.log(`${site}/${folder}/: ${files.length} files, ${sizeOf(files)} KiB compressed. Upload ${site}/ as it is.`);
  return 0;
}
