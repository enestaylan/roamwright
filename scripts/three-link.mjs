/**
 * The world's own Three.js: the classes and constants its page, workers, parts and engine files import, and no others.
 *
 * What they import is known only once they are linked, and they are linked against the file's name, which its content gives. So
 * they are linked against the subset of the last build, and once more only when they turn out to need another.
 * @module
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundleCacheRoot } from './build-cache.mjs';

const THREE = '\0three';
const threeEntry = resolveModule => join(dirname(resolveModule('three')), '../build/three.module.js');
const exportsOf = async resolveModule => Object.keys(await import(pathToFileURL(threeEntry(resolveModule))));

/**
 * Three.js in a Rollup link: a module that hands on each of its exports from the self-hosted file, so that Rollup can tell which
 * of them the linked files use, through a namespace too, and names one that Three.js does not have.
 *
 * @param {string} url The self-hosted file as the linked files import it.
 * @param {(specifier: string) => string} resolveModule Consumer module resolver.
 * @returns {Promise<object>} The link's plugin.
 */
export async function threeLink(url, resolveModule) {
  const available = await exportsOf(resolveModule);
  return {
    name: 'three-names',
    resolveId(id, importer) {
      if (importer === THREE) return { id: url, external: true };
      return id === 'three' || id === url ? { id: THREE, moduleSideEffects: false } : null;
    },
    load: id => (id === THREE ? `export { ${available.join(', ')} } from ${JSON.stringify(url)};` : null),
  };
}

/**
 * Rollup's warnings in a link with `threeLink`: an export that is missing is an error.
 *
 * @param {object} warning What Rollup found.
 * @param {(warning: object) => void} warn Rollup's own way to tell it.
 */
export function linkWarnings(warning, warn) {
  if (warning.code === 'MISSING_EXPORT') throw new Error(warning.message);
  if (warning.code !== 'UNUSED_EXTERNAL_IMPORT') warn(warning);
}

/**
 * The Three.js exports that linked files use.
 *
 * @param {Array<{ three: string[] }>} files What each imports of the self-hosted file.
 * @param {(specifier: string) => string} resolveModule Consumer module resolver.
 * @returns {Promise<string[]>} Their names, sorted.
 */
export async function threeNames(files, resolveModule) {
  const names = new Set(files.flatMap(file => file.three));
  const { length } = await exportsOf(resolveModule);
  if (names.size === length || names.has('*')) {
    throw new Error(`All ${length} Three.js exports are reachable. Name the members used by computed or escaped namespaces.`);
  }
  return [...names].sort();
}

/**
 * Writes the self-hosted Three.js with these exports alone, named by its content, in place of any other.
 *
 * @param {object} esbuild esbuild module.
 * @param {string[]} names The exports.
 * @param {(specifier: string) => string} resolveModule Consumer module resolver.
 * @param {string | string[]} [target] esbuild's language target.
 * @param {string} [directory='vendor/three'] Where it is written.
 * @returns {Promise<string>} The file's name.
 */
export async function buildThreeSubset(esbuild, names, resolveModule, target, directory = 'vendor/three') {
  const { outputFiles } = await esbuild.build({
    stdin: { contents: `export { ${names.join(', ')} } from './three.module.js';`, resolveDir: dirname(threeEntry(resolveModule)) },
    bundle: true,
    format: 'esm',
    target,
    treeShaking: true,
    minify: true,
    legalComments: 'none',
    write: false,
  });
  const bytes = outputFiles[0].contents;
  const file = `three-${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}.min.js`;
  mkdirSync(directory, { recursive: true });
  for (const old of readdirSync(directory)) {
    if (old !== file && /^three-[0-9a-f]{16}\.min\.js$/.test(old)) rmSync(join(directory, old));
  }
  writeFileSync(join(directory, file), bytes);
  return file;
}

/**
 * Links with the subset the last build here needed, and again when this one needs another.
 *
 * @param {object} options
 * @param {(names: string[]) => Promise<string>} options.subset Writes a subset and gives its file's name.
 * @param {(file: string) => Promise<{ three: string[] }>} options.link Links against that file; `three` is what
 *   the linked files use of it, which does not hang on the file's name.
 * @param {string | null} [options.cacheRoot] Where the names are kept.
 * @returns {Promise<object>} What the last link gave, and `threeFile`.
 */
export async function linkWithThree({ subset, link, cacheRoot = bundleCacheRoot() }) {
  const keep = cacheRoot && process.env.BUNDLE_CACHE !== '0' && join(cacheRoot, 'three-names.json');
  let names = keep && existsSync(keep) ? JSON.parse(readFileSync(keep, 'utf8')) : [];
  for (let round = 1; round <= 3; round++) {
    const threeFile = await subset(names);
    const linked = await link(threeFile);
    if (linked.three.join() === names.join()) return { ...linked, threeFile };
    names = linked.three;
    if (!keep) continue;
    mkdirSync(cacheRoot, { recursive: true });
    writeFileSync(`${keep}.${process.pid}`, JSON.stringify(names)); // another build may read it now
    renameSync(`${keep}.${process.pid}`, keep);
  }
  throw new Error('What the linked files use of Three.js changes with the name of its file');
}
