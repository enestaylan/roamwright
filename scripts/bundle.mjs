// Two-pass application + vendor bundler for worlds built on Roamwright.
// Pass 1 evaluates `values` and `split` data modules and builds the import graph to determine which modules
// every page or worker loads at startup, tree-shakes the installed Roamwright engine, and bundles Three.js.
// Pass 2 builds the application against the self-hosted engine bundles and links final chunks via `linkApp`.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { linkApp } from './app-parts.mjs';
import { filesUnder } from './build-cache.mjs';
import { checkedLiteral, walkReach } from './module-graph.mjs';
import { buildThreeSubset } from './three-bundle.mjs';
import { buildRoamwright, buildThree, engineImports, partitionOptionalEngine, pruneEngine, usedEngineExports } from './vendor.mjs';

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

async function writtenOut(filePath) {
  const lines = [];
  for (const [name, value] of Object.entries(await import(pathToFileURL(filePath).href))) {
    lines.push(`export const ${name} = ${checkedLiteral(value, `${relative('.', filePath)}: ${name}`)};`);
  }
  return lines.join('\n') + '\n';
}

async function splitOut(filePath, pieces) {
  const exports = Object.entries(await import(pathToFileURL(filePath).href));
  if (exports.length !== 1) throw new Error(`${relative('.', filePath)} is split, so it has one export, not ${exports.length}`);
  const [[name, loaders]] = exports;
  const home = relative('.', filePath).split(sep).join('/').replace(/\.js$/, '');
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
 * @param {string[]} [config.legacyAddons=[]] Optional Three.js JSM add-on paths (without `.js`) mirrored to `vendor/three/addons`.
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
  legacyAddons = [],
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
    const contents = isValues(path) ? await writtenOut(path) : readFileSync(path, 'utf8');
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
  const pieces = new Map();
  const dataModules = {
    name: 'world-data',
    resolveId: id => (id.startsWith('split:') ? id : null),
    load: id => (id.startsWith('split:') ? pieces.get(id.slice('split:'.length)) : shapedSource(id, pieces)),
  };
  const engineRoot = dirname(resolveModule('roamwright'));
  const engineSources = filesUnder(
    join(engineRoot, 'index.js'),
    join(engineRoot, 'geometry'),
    join(engineRoot, 'math'),
    join(engineRoot, 'motion'),
    join(engineRoot, 'rendering'),
    join(engineRoot, 'runtime'),
    join(engineRoot, 'package.json'),
  );
  const three = await timed('buildThreeSubset', () =>
    buildThreeSubset(
      esbuild,
      rollup,
      {
        entryPoints: options.entryPoints,
        target: options.target,
        plugins: [dataModules],
        cacheSources: [...[...imports.keys()].filter(path => existsSync(path)), ...engineSources],
        cacheOptions: {
          values: valueRoots.map(path => relative('.', path).split(sep).join('/')),
          split: splitPaths.map(path => relative('.', path).split(sep).join('/')),
        },
      },
      resolveModule,
    ),
  );
  const allEngine = engineUsedBy(imports.keys());
  const startupEngine = engineUsedBy([...page, ...everyLand]);
  const workerBoot = reach(workerEntries, STATIC);
  const workerStartupEngine = engineUsedBy(workerBoot);
  // A job can itself load a feature on demand. Only its static imports belong in the shared jobs bundle.
  const workerJobsEngine = engineUsedBy(reach([...workerBoot].flatMap(fetched), STATIC));
  const optionalGroups = partitionOptionalEngine(allEngine, {
    excluded: new Set([...workerStartupEngine, ...workerJobsEngine, ...startupEngine]),
    lands: landEntries.map(p => engineUsedBy(reach([resolve(p)]))),
    staticLands: lands.map(land => engineUsedBy(land)),
  });
  const engine = await timed('buildRoamwright', () =>
    buildRoamwright(esbuild, {
      threeFile: three.file,
      all: allEngine,
      used: usedEngineExports(outputFiles, metafile.outputs, { parse }),
      startup: startupEngine,
      workerStartup: workerStartupEngine,
      workerJobs: workerJobsEngine,
      optionalGroups,
      rollup,
      terser,
      revision,
      compactShaders,
      cacheSources,
      resolveModule,
    }),
  );

  const define = revisionsScript
    ? { 'import.meta.bakeRevisions': execFileSync(process.execPath, [revisionsScript], { encoding: 'utf8' }).trim() }
    : undefined;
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
      plugins: [sharedThree(three.file), engine.plugin, shaping(extraImports)],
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
    }),
  );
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
  await timed('writing out', () => {
    writeFileSync(join(options.outdir, 'roamwright.json'), JSON.stringify({ ...engine.manifest, threeFile: three.file, byAppFile }));
    pruneEngine(engine.manifest.files);
    if (metafilePath) writeFileSync(metafilePath, JSON.stringify({ outputs }));
  });

  if (legacyAddons.length) {
    const legacyRoot = 'node_modules/three/examples/jsm';
    await timed('legacy add-ons', () =>
      esbuild.build({
        entryPoints: legacyAddons.map(name => join(legacyRoot, name + '.js')),
        outbase: legacyRoot,
        outdir: 'vendor/three/addons',
        format: 'esm',
        target: options.target,
        treeShaking: true,
        minify: true,
        legalComments: 'none',
      }),
    );
  }
  return { outputs, engineManifest: engine.manifest };
}
