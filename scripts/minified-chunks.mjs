// Terser for a bundle's chunks, once for each chunk's text: a change to one part of a world minifies that part, where Rollup's
// own plugin minifies a thousand others again. The kept text is found by everything it was made from, so it can only be right.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundleCacheRoot, packageVersion } from './build-cache.mjs';
import { guardDefaultParamScope } from './default-param-guard.mjs';

const FORMAT = 1;
const HOUR_MS = 60 * 60 * 1000;
const KEPT_MS = 3 * 24 * HOUR_MS;
// The names a chunk gives to the files it imports change with those files, and not what it does: what Rollup writes for a hash it
// has yet to work out, numbered over the whole bundle, and the hash in the name of an engine file.
const NAMED = /!~\{[0-9a-zA-Z_$]+\}~|(?<=-)[0-9a-f]{8}(?=\.js["'`])/g;

/**
 * A chunk's text with the hashes of the files it imports numbered in the order they come in it, at their own lengths.
 *
 * @param {string} code The chunk's text.
 * @returns {{ text: string, restore: (minified: string) => string }} That text, and the way back to their own.
 */
export function numbered(code) {
  const there = new Map();
  const text = code.replace(NAMED, found => {
    if (!there.has(found)) {
      const number = there.size.toString(16);
      there.set(found, found.startsWith('!') ? `!~{${number.padStart(found.length - 5, '0')}}~` : number.padStart(8, '0'));
    }
    return there.get(found);
  });
  const back = new Map([...there].map(([from, to]) => [to, from]));
  return { text, restore: minified => minified.replace(NAMED, found => back.get(found) ?? found) };
}

function prune(root) {
  const marker = join(root, 'pruned');
  const now = Date.now();
  if (existsSync(marker) && now - statSync(marker).mtimeMs < HOUR_MS) return;
  writeFileSync(marker, '');
  for (const shelf of readdirSync(root, { withFileTypes: true })) {
    if (!shelf.isDirectory()) continue;
    for (const name of readdirSync(join(root, shelf.name))) {
      const file = join(root, shelf.name, name);
      try {
        if (now - statSync(file).mtimeMs > KEPT_MS) rmSync(file, { force: true });
      } catch {
        // Another builder pruned it first.
      }
    }
  }
}

/**
 * The Rollup output plugin that checks (default-param-guard.mjs) and minifies every chunk, or takes it as it was kept.
 *
 * @param {Function} terser `@rollup/plugin-terser` factory.
 * @param {object} options Its options.
 * @param {(specifier: string) => string} resolveModule Consumer module resolver, for the minifier's version.
 * @param {string | null} [cacheRoot] Cache root; defaults to the shared Git cache.
 * @returns {{ name: string, renderChunk: Function }} The plugin.
 */
export function minifiedChunks(terser, options, resolveModule, cacheRoot = bundleCacheRoot()) {
  const guard = guardDefaultParamScope();
  const { maxWorkers, ...shaping } = options;
  const minifier = terser({ ...shaping, maxWorkers });
  const root = process.env.BUNDLE_CACHE === '0' || !cacheRoot ? null : join(cacheRoot, 'chunks');
  const made = createHash('sha256').update(`chunk-${FORMAT}\0${JSON.stringify(shaping)}\0`);
  // what keeps nothing needs no version
  for (const name of root ? ['terser', '@rollup/plugin-terser'] : []) made.update(`${name} ${packageVersion(resolveModule, name)}\0`);
  for (const script of ['minified-chunks.mjs', 'default-param-guard.mjs']) made.update(readFileSync(new URL(script, import.meta.url)));
  let taken = 0;
  let minified = 0;
  return {
    name: 'minified-chunks',
    async renderChunk(code, chunk, outputOptions) {
      const { text, restore } = numbered(code);
      const key = made.copy().update(text).digest('hex');
      const shelf = root && join(root, key.slice(0, 2));
      const file = root && join(shelf, key);
      if (file && existsSync(file)) {
        try {
          const kept = readFileSync(file, 'utf8');
          if (Date.now() - statSync(file).mtimeMs > HOUR_MS) utimesSync(file, new Date(), new Date());
          taken++;
          return { code: restore(kept), map: null };
        } catch {
          // Pruned since: minified again.
        }
      }
      guard.renderChunk.call(this, code, chunk);
      const result = await minifier.renderChunk.call(this, text, chunk, outputOptions);
      minified++;
      if (file) {
        mkdirSync(shelf, { recursive: true });
        const incoming = `${file}.${process.pid}`;
        writeFileSync(incoming, result);
        renameSync(incoming, file);
      }
      return { code: restore(result), map: null };
    },
    generateBundle() {
      if (process.env.BUNDLE_TIMES === '1') console.error(`bundle chunks: ${minified} minified, ${taken} taken`);
      if (root && existsSync(root)) prune(root);
    },
  };
}
