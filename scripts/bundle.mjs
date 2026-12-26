/**
 * Bundles a world for the web: its application, its workers and the engine.
 * @module
 */

// Two-pass application + vendor bundler for worlds built on Roamwright.
// Pass 1 evaluates `values` and `split` data modules and builds the import graph to determine which modules
// every page or worker loads at startup, tree-shakes the installed Roamwright engine, and bundles Three.js.
// Pass 2 builds the application against the self-hosted engine bundles and links final chunks via `linkApp`.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { heldIn, takeOut } from '../runtime/loading/held-back.js';
import { linkApp } from './app-parts.mjs';
import { checkedLiteral, walkReach } from './module-graph.mjs';
import { buildThreeSubset, linkWithThree, threeNames } from './three-link.mjs';
import {
  buildRoamwright,
  buildThree,
  engineImports,
  partitionJobEngine,
  partitionOptionalEngine,
  pruneEngine,
  usedEngineExports,
} from './vendor.mjs';

const STATIC = ['import-statement'];
const TIMES = process.env.BUNDLE_TIMES === '1';

async function timed(name, run) {
  if (!TIMES) return run();
  const start = performance.now();
  try {
    return await run();
  } finally {
    console.error(`bundle ${name}: ${((performance.now() - start) / 1000).toFixed(3)} s`);
  }
}

const importLine = (from, to) => {
  const rel = relative(join(from, '..'), to).split('\\').join('/');
  return `\nimport ${JSON.stringify(rel.startsWith('.') ? rel : './' + rel)};`;
};

const homeOf = filePath => relative('.', filePath).split(sep).join('/').replace(/\.js$/, '');

/**
 * A module of values as the page gets it: its exports as literals. What one of them holds back (runtime/loading/held-back.js) is left
 * out of its data and goes into a part of its own.
 * @param {string} filePath The module, evaluated here.
 * @param {Map<string, string>} pieces Where the parts' sources are put, by path.
 * @returns {Promise<string>} The module's source.
 */
export async function writtenOut(filePath, pieces) {
  const exports = Object.entries(await import(pathToFileURL(filePath).href)),
    lines = [],
    slim = new Map(); // the export's name -> its data without what is held back
  for (const [name, value] of exports) {
    const held = heldIn(value);
    if (!held) continue;
    const root = exports.find(([, data]) => data === held.root)?.[0];
    if (!root) throw new Error(`${relative('.', filePath)}: ${name} holds back fields of data the module does not export`);
    // a copy in which no two records are one object: what is taken from one is not missing from the next
    const data = slim.get(root) ?? new Function('return ' + checkedLiteral(held.root, `${relative('.', filePath)}: ${root}`))(),
      part = `${homeOf(filePath)}/${name}.js`;
    slim.set(root, data);
    pieces.set(part, `export default ${checkedLiteral(takeOut(data, held.paths), `${relative('.', filePath)}: ${name}`)};\n`);
    lines.push(
      `export const ${name} = heldRest(${root}, ${JSON.stringify(held.paths)}, () => import(${JSON.stringify('split:' + part)}).then(m => m.default));`,
    );
  }
  if (lines.length) lines.unshift("import { heldRest } from 'roamwright/runtime/loading/held-back.js';");
  const data = exports
    .filter(([, value]) => !heldIn(value))
    .map(([name, value]) => `export const ${name} = ${checkedLiteral(slim.get(name) ?? value, `${relative('.', filePath)}: ${name}`)};`);
  return [...data, ...lines].join('\n') + '\n';
}

async function splitOut(filePath, pieces) {
  const exports = Object.entries(await import(pathToFileURL(filePath).href));
  if (exports.length !== 1) throw new Error(`${relative('.', filePath)} is split, so it has one export, not ${exports.length}`);
  const [[name, loaders]] = exports;
  const home = homeOf(filePath);
  const lines = [];
  for (const [key, load] of Object.entries(loaders)) {
    const part = `${home}/${encodeURIComponent(key)}.js`;
    pieces.set(part, `export default ${checkedLiteral(await load(), `${home}: ${name}.${key}`)};\n`);
    lines.push(`${JSON.stringify(key)}: () => import(${JSON.stringify('split:' + part)}).then(m => m.default),`);
  }
  return `export const ${name} = {\n${lines.join('\n')}\n};\n`;
}

/**
 * Bundles a world's browser application, workers, self-hosted Three.js, and tree-shaken Roamwright engine.
 *
 * @param {object} config
 * @param {object} config.esbuild esbuild module.
 * @param {Function} config.rollup Rollup's `rollup` function.
 * @param {Function} config.terser `@rollup/plugin-terser` factory.
 * @param {(source: string, opts: object) => object} config.parse ESTree parser (`acorn.parse`).
 * @param {string | number} config.revision Three.js `REVISION`.
 * @param {(specifier: string) => string} config.resolveModule Consumer `require.resolve`.
 * @param {(sources: Record<string, string>) => Record<string, string>} config.compactShaders Shader compactor callback.
 * @param {string[]} [config.cacheSources] Consumer scripts affecting supplied callbacks; required to cache the engine stage.
 * @param {object} config.buildOptions JSON options (esbuild options plus `metafile`, `lands`, `values`, `split`).
 * @param {string} [config.revisionsScript] Script run in a fresh Node process to produce `import.meta.bakeRevisions`.
 * @returns {Promise<{ outputs: object, engineManifest: object }>}
 */
export async function bundleApp({
  esbuild,
  rollup,
  terser,
  parse,
  revision,
  resolveModule,
  compactShaders,
  cacheSources,
  buildOptions,
  revisionsScript = '',
}) {
  const { metafile: metafilePath, lands: landEntries = [], values = [], split = [], ...options } = buildOptions;
  const [pageEntry, ...workerEntries] = options.entryPoints.map(p => resolve(p));
  const valueRoots = values.map(p => resolve(p));
  const splitPaths = split.map(p => resolve(p));
  const isValues = p => valueRoots.some(root => p === root || p.startsWith(root + sep));

  const sharedThree = file => ({
    name: 'self-hosted-three',
    setup(build) {
      build.onResolve({ filter: /^three$/ }, () => ({ path: '../vendor/three/' + file, external: true }));
    },
  });

  async function shapedSource(path, pieces, more = []) {
    if (splitPaths.includes(path)) return splitOut(path, pieces);
    if (!more.length && !isValues(path)) return null;
    const contents = isValues(path) ? await writtenOut(path, pieces) : readFileSync(path, 'utf8');
    return contents + more.join('') + '\n';
  }
  const shaping = (extra = () => []) => ({
    name: 'shaping',
    setup(build) {
      const pieces = new Map();
      build.onResolve({ filter: /^split:/ }, args => ({ path: args.path.slice('split:'.length), namespace: 'split' }));
      build.onLoad({ filter: /.*/, namespace: 'split' }, args => ({ contents: pieces.get(args.path), loader: 'js' }));
      build.onLoad({ filter: /\.js$/, namespace: 'file' }, async args => {
        const contents = await shapedSource(args.path, pieces, extra(args.path));
        return contents === null ? undefined : { contents, loader: 'js' };
      });
    },
  });

  const { metafile, outputFiles } = await timed('esbuild page graph', () =>
    esbuild.build({
      ...options,
      treeShaking: true,
      legalComments: 'none',
      external: ['roamwright/*'],
      write: false,
      metafile: true,
      logLevel: 'silent',
      plugins: [sharedThree('three.module.min.js'), shaping()],
    }),
  );
  for (const [file, input] of Object.entries(metafile.inputs))
    if (input.imports.some(({ original }) => original === 'roamwright'))
      throw new Error(`${file} imports all of roamwright: a page of parts takes each module by its path (roamwright/rendering/...)`);
  const imports = new Map(Object.entries(metafile.inputs).map(([p, input]) => [resolve(p), input.imports]));
  const reach = (from, kinds) => walkReach(imports, from, { kinds, resolvePath: p => resolve(p) });
  const fetched = p =>
    imports
      .get(p)
      .filter(i => i.kind === 'dynamic-import' && !i.external)
      .map(i => resolve(i.path));

  const workers = reach(workerEntries);
  const pageReach = reach([pageEntry]);
  const pageParts = new Set([...pageReach].flatMap(fetched).filter(p => !workers.has(p)));

  const lands = landEntries.map(p => reach([resolve(p)], STATIC));
  const page = reach([pageEntry], STATIC);
  const everyLand = lands.length
    ? [...lands[0]].filter(p => !page.has(p) && !landEntries.some(e => resolve(e) === p) && lands.every(land => land.has(p)))
    : [];

  const hosts = new Map([...pageParts].map(p => [p, pageEntry]));
  for (const entry of workerEntries) {
    const own = reach([entry]);
    const other = reach(workerEntries.filter(p => p !== entry));
    for (const part of [...own].flatMap(fetched)) {
      if (!pageReach.has(part) && !other.has(part)) hosts.set(part, entry);
    }
  }
  const extraImports = p => {
    if (p === pageEntry) return everyLand.map(to => importLine(p, to));
    const host = hosts.get(p);
    return host ? [importLine(p, host)] : [];
  };
  const engineUsedBy = paths => engineImports([...paths].flatMap(p => imports.get(p)));

  await timed('buildThree', () => buildThree(esbuild, { resolveModule }));
  const allEngine = engineUsedBy(imports.keys());
  const startupEngine = engineUsedBy([...page, ...everyLand]);
  const workerBoot = reach(workerEntries, STATIC);
  const workerStartupEngine = engineUsedBy(workerBoot);
  // A job can itself load a feature on demand. Only its static imports belong in the shared jobs bundle.
  const jobScripts = [...new Set([...workerBoot].flatMap(fetched))];
  const workerJobsEngine = engineUsedBy(reach(jobScripts, STATIC));
  const jobGroups = partitionJobEngine(new Map(jobScripts.map(script => [script, engineUsedBy(reach([script], STATIC))])));
  const optionalGroups = partitionOptionalEngine(allEngine, {
    excluded: new Set([...workerStartupEngine, ...workerJobsEngine, ...startupEngine]),
    lands: landEntries.map(p => engineUsedBy(reach([resolve(p)]))),
    staticLands: lands.map(land => engineUsedBy(land)),
  });
  // What the jobs of a worker and a land both build with is a file of its own: a land that needs a wall of it does not read all that only the
  // jobs know (`work`).
  for (const id of lands.flatMap(land => [...engineUsedBy(land)]))
    if (workerJobsEngine.has(id) && !startupEngine.has(id) && !workerStartupEngine.has(id)) {
      workerJobsEngine.delete(id);
      optionalGroups.set(id, 'optional-work');
    }
  const usedOfEngine = usedEngineExports(outputFiles, metafile.outputs, { parse });
  const define = revisionsScript
    ? { 'import.meta.bakeRevisions': execFileSync(process.execPath, [revisionsScript], { encoding: 'utf8' }).trim() }
    : undefined;
  const link = async threeFile => {
    const engine = await timed('buildRoamwright', () =>
      buildRoamwright(esbuild, {
        threeFile,
        all: allEngine,
        used: usedOfEngine,
        startup: startupEngine,
        workerStartup: workerStartupEngine,
        workerJobs: workerJobsEngine,
        jobGroups,
        optionalGroups,
        rollup,
        terser,
        revision,
        compactShaders,
        cacheSources,
        resolveModule,
      }),
    );
    const result = await timed('esbuild final page + workers', () =>
      esbuild.build({
        ...options,
        // Leave identifier mangling to Rollup + Terser in linkApp: esbuild's 1-letter locals and chunk exports
        // can collide in default-parameter expressions, which Terser mis-scopes into the function body.
        minify: false,
        minifySyntax: Boolean(options.minify),
        minifyWhitespace: Boolean(options.minify),
        treeShaking: true,
        legalComments: 'none',
        write: false,
        ...(define ? { define } : {}),
        metafile: true,
        plugins: [sharedThree(threeFile), engine.plugin, shaping(extraImports)],
      }),
    );
    const outputs = await timed('linkApp', () =>
      linkApp({
        result,
        directory: options.outdir,
        entries: options.entryPoints,
        rollup,
        terser,
        compactShaders,
        resolveModule,
        threeUrl: '../vendor/three/' + threeFile,
      }),
    );
    return { engine, outputs, three: await threeNames([...Object.values(engine.outputs), ...Object.values(outputs)], resolveModule) };
  };
  let before = [];
  const { engine, outputs, threeFile } = await linkWithThree({
    subset: names => buildThreeSubset(esbuild, names, resolveModule, options.target),
    link: async file => {
      const linked = await link(file);
      for (const old of before) if (!(old in linked.outputs)) rmSync(old, { force: true });
      before = Object.keys(linked.outputs);
      return linked;
    },
  });
  // Check the separately linked groups as well. Their exported API can keep bindings
  // that a single combined app/engine graph would otherwise eliminate.
  await timed('verify page + workers', () =>
    esbuild.build({
      entryPoints: [
        ...options.entryPoints.map(entry => join(options.outdir, basename(entry))),
        ...engine.manifest.files.map(file => join('vendor', file)),
      ],
      outdir: options.outdir + '-verify',
      entryNames: '[dir]/[name]',
      bundle: true,
      splitting: true,
      write: false,
      logOverride: { 'import-is-undefined': 'error' },
      format: 'esm',
      logLevel: 'silent',
    }),
  );
  // App parts restore the engine files they import when a newer build replaces the offline copy.
  const byAppFile = {};
  for (const [file, output] of Object.entries(outputs)) {
    const dependencies = new Set(
      output.imports.filter(dep => dep.kind === 'import-statement').flatMap(dep => engine.staticFiles.get(dep.path) ?? []),
    );
    if (dependencies.size) byAppFile[basename(file)] = [...dependencies].sort();
  }
  const homes = Object.fromEntries(Object.entries(outputs).map(([file, { home }]) => [basename(file), home]));
  await timed('writing out', () => {
    writeFileSync(join(options.outdir, 'roamwright.json'), JSON.stringify({ ...engine.manifest, threeFile, byAppFile, homes }));
    pruneEngine(engine.manifest.files);
    if (metafilePath) writeFileSync(metafilePath, JSON.stringify({ outputs }));
  });
  return { outputs, engineManifest: engine.manifest };
}
