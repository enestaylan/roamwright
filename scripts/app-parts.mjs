/**
 * Writes a world's bundled application out as an entry and its parts.
 * @module
 */

// Links browser entry points and lazy parts with Rollup + Terser after shader compaction.
// Keeps every land, scene, and worker job as its own chunk while coalescing modules that always
// download together with the page entry and respecting each worker's independent module graph.
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { cachedStage } from './build-cache.mjs';
import { minifiedChunks } from './minified-chunks.mjs';
import { walkReach } from './module-graph.mjs';
import { linkWarnings, threeLink } from './three-link.mjs';

/**
 * Links an esbuild metafile result into minified ESM entry and chunk files under `directory`.
 *
 * @param {object} options
 * @param {{ metafile: { outputs: Record<string, object> }, outputFiles: Array<{ path: string, text: string }> }} options.result
 * @param {string} options.directory Output directory for linked files.
 * @param {string[]} options.entries Entry point source paths (`entries[0]` is the page entry; the rest are workers).
 * @param {Function} options.rollup Rollup's `rollup` function.
 * @param {Function} options.terser `@rollup/plugin-terser` factory.
 * @param {(sources: Record<string, string>) => Record<string, string>} options.compactShaders Shader compactor callback.
 * @param {(specifier: string) => string} options.resolveModule Consumer module resolver used for cache versions.
 * @param {string} [options.workerPrefix='src/workers/'] Source prefix identifying lazy worker jobs.
 * @param {string} [options.externalPrefix='../vendor/'] External import prefix left unbundled.
 * @param {string} [options.threeUrl] The self-hosted Three.js as the files import it.
 * @returns {Promise<Record<string, { entryPoint?: string, imports: Array<{ path: string, kind: string, external?: boolean }>,
 *   three: string[], home: string }>>} The files written, each with its imports, the Three.js exports it uses and its home: the source module
 *   that names it from build to build (the first of its own by name, which no other file holds; `<entry>#entry` when it has none).
 */
export async function linkApp({
  result,
  directory,
  entries,
  rollup,
  terser,
  compactShaders,
  resolveModule,
  workerPrefix = 'src/workers/',
  externalPrefix = '../vendor/',
  threeUrl,
}) {
  const outputs = result.metafile.outputs;
  const sources = new Map(result.outputFiles.map(file => [file.path, file.text]));
  const shaders = Object.fromEntries([...sources].filter(([, code]) => code.includes('/* glsl */')));
  for (const [file, code] of Object.entries(compactShaders(shaders))) sources.set(file, code);
  const original = new Map(Object.entries(outputs).map(([file, info]) => [resolve(file), info]));
  const inputs = entries.map(entry => join(directory, basename(entry)));
  const closure = file => walkReach(outputs, [file], { kinds: ['import-statement'], includeExternal: true });
  const [page, ...workerStarts] = inputs.map(closure);
  const jobs = Object.entries(outputs).filter(
    ([, info]) => info.entryPoint?.startsWith(workerPrefix) && !entries.includes(info.entryPoint),
  );
  const jobGraphs = jobs.map(([file]) => closure(file));
  const workerModules = new Set(workerStarts.flatMap(graph => [...graph]));
  const groups = new Map();
  for (const file of page) {
    if (!outputs[file] || inputs.includes(file)) continue;
    const hosts = workerStarts.map(graph => Number(graph.has(file))).join('');
    const later = workerModules.has(file) ? '' : jobGraphs.map(graph => Number(graph.has(file))).join('');
    groups.set(resolve(file), 'boot-' + hosts + '-' + later);
  }
  // An entry whose modules others share is a file that only hands their exports on: it holds none of its own, and is told from them so.
  const homeOf = chunk =>
    chunk.moduleIds.flatMap(id => Object.keys(original.get(id)?.inputs ?? {})).sort()[0] ??
    `${original.get(chunk.facadeModuleId)?.entryPoint}#entry`;
  const cached = await cachedStage({
    name: 'app-link',
    sources: [...sources].map(([path, contents]) => ({ path, contents })),
    options: {
      directory,
      entries: entries.map(entry => relative(process.cwd(), resolve(entry)).split(sep).join('/')),
      workerPrefix,
      externalPrefix,
      threeUrl,
      outputs,
    },
    resolveModule,
    cacheRoot: isAbsolute(directory) ? null : undefined,
    build: async () => {
      const bundle = await rollup({
        input: inputs.map(file => resolve(file)),
        treeshake: 'recommended',
        external: id => id.startsWith(externalPrefix) && id !== threeUrl,
        makeAbsoluteExternalsRelative: false,
        onwarn: linkWarnings,
        plugins: [
          threeUrl && (await threeLink(threeUrl, resolveModule)),
          {
            name: 'linked-modules',
            resolveId(id, importer) {
              const file = resolve(importer ? dirname(importer) : '.', id);
              return sources.has(file) ? file : null;
            },
            load: id => sources.get(id),
          },
        ],
      });
      try {
        const { output } = await bundle.generate({
          format: 'esm',
          entryFileNames: '[name].js',
          chunkFileNames: 'part-[hash].js',
          hashCharacters: 'hex',
          // Exports keep their names. Lettered in turn (a, b, c), one more in a shared part gave every later one another letter, and so
          // every file that imports it other content.
          minifyInternalExports: false,
          onlyExplicitManualChunks: true,
          hoistTransitiveImports: false,
          manualChunks(id) {
            const info = original.get(id);
            if (info?.entryPoint && !entries.includes(info.entryPoint)) return basename(id, '.js');
            return groups.get(id);
          },
          plugins: [
            minifiedChunks(
              terser,
              {
                ecma: 2022,
                module: true,
                compress: { passes: 2, module: true },
                mangle: { module: true },
                format: { comments: false },
                maxWorkers: 2,
              },
              resolveModule,
              isAbsolute(directory) ? null : undefined,
            ),
          ],
        });
        mkdirSync(directory, { recursive: true });
        const files = new Set(output.map(chunk => chunk.fileName));
        const linked = {};
        const retained = new Set();
        for (const chunk of output) {
          const file = join(directory, chunk.fileName);
          const entryPoint = original.get(chunk.facadeModuleId)?.entryPoint;
          if (entryPoint) retained.add(entryPoint);
          const imports = (paths, kind) =>
            paths.map(path => (files.has(path) ? { path: join(directory, path), kind } : { path, kind, external: true }));
          linked[file] = {
            entryPoint,
            imports: [...imports(chunk.imports, 'import-statement'), ...imports(chunk.dynamicImports, 'dynamic-import')],
            three: chunk.importedBindings[threeUrl] ?? [],
            home: homeOf(chunk),
          };
          writeFileSync(file, chunk.code);
        }
        for (const { entryPoint } of Object.values(outputs)) {
          if (entryPoint && !retained.has(entryPoint)) throw Error('Missing lazy entry ' + entryPoint);
        }
        return { value: linked, files: Object.keys(linked) };
      } finally {
        await bundle.close();
      }
    },
  });
  return cached.value;
}
