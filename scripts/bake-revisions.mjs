// Content-addressed bake-revision fingerprinting for cached procedural terrain / field bakes.
// Bundles each target's entry arithmetic with esbuild while replacing large data imports with
// content-hashed opaque external specifiers, hashing the resulting tree-shaken code alongside
// the locked engine version and any upstream parent hashes.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { checkedLiteral } from './module-graph.mjs';

const sha256 = value => createHash('sha256').update(value).digest('hex');

/**
 * Computes a SHA-256 fingerprint for a single bake target.
 *
 * @param {object} config
 * @param {object} config.esbuild esbuild module providing `build`.
 * @param {string} config.rootDir Resolution root for the synthetic entry source.
 * @param {string} config.engineVersion Installed Roamwright version string.
 * @param {string} config.engineResolved Resolved package URL/integrity from lockfile.
 * @param {string} config.entry Synthetic ESM re-export snippet naming the functions to fingerprint.
 * @param {Record<string, unknown>} config.data Top-level plain-data inputs exposed via virtual module `ground-values`.
 * @param {string[]} [config.parents=[]] Upstream revision hashes this bake depends on.
 * @param {RegExp} [config.dataImportPattern] Regex rewriting the world's data module import into `import * as <binding> from "ground-values";`.
 * @param {string} [config.dataImportReplacement] Replacement string for `dataImportPattern`.
 * @param {Array<{ filter: RegExp, exportName: string, value: unknown, tag: string }>} [config.virtualOverrides=[]] Additional modules replaced by hashed external inputs.
 * @param {RegExp | null} [config.externalFilter=null] Runtime-only modules (scheduling/persistence) excluded from the fingerprint.
 * @returns {Promise<string>}
 */
export async function computeBakeSignature({
  esbuild,
  rootDir,
  engineVersion,
  engineResolved,
  entry,
  data,
  parents = [],
  dataImportPattern = null,
  dataImportReplacement = '',
  virtualOverrides = [],
  externalFilter = null,
}) {
  const inputHash = value => sha256(checkedLiteral(value, 'terrain input'));
  const result = await esbuild.build({
    stdin: { contents: entry, resolveDir: rootDir },
    bundle: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    write: false,
    plugins: [
      {
        name: 'bake-inputs',
        setup(b) {
          b.onResolve({ filter: /^ground-values$/ }, () => ({ path: 'ground-values', namespace: 'signature' }));
          b.onLoad({ filter: /.*/, namespace: 'signature' }, () => ({
            contents: Object.entries(data)
              .map(([name, value]) => `export {default as ${name}} from "input:${name}-${inputHash(value)}"`)
              .join('\n'),
          }));
          b.onResolve({ filter: /^input:/ }, args => ({ path: args.path, external: true, sideEffects: false }));
          for (const override of virtualOverrides) {
            b.onLoad({ filter: override.filter }, () => ({
              contents: `export {default as ${override.exportName}} from "input:${override.tag}-${inputHash(override.value)}"`,
            }));
          }
          if (dataImportPattern) {
            b.onLoad({ filter: /\.js$/ }, args => {
              const source = readFileSync(args.path, 'utf8');
              const contents = source.replace(dataImportPattern, dataImportReplacement);
              return source === contents ? undefined : { contents, resolveDir: dirname(args.path) };
            });
          }
          if (externalFilter) {
            b.onResolve({ filter: externalFilter }, a => ({ path: a.path, external: true }));
          }
        },
      },
    ],
  });
  return sha256(JSON.stringify([engineVersion, engineResolved, ...parents, result.outputFiles[0].text]));
}
