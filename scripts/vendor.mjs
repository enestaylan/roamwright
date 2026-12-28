// Self-hosted Three.js and Roamwright engine vendor bundling helpers.
// Bundles the locked Three.js core module and tree-shaken Roamwright groups (engine, worker, jobs, optional)
// into `vendor/` so a world update can reuse cached engine and Three.js bundles across deployments.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { cachedStage, filesUnder, manifestOf } from './build-cache.mjs';
import { engineGroup, sharedChunks } from './engine-groups.mjs';
import { minifiedChunks } from './minified-chunks.mjs';
import { walkReach } from './module-graph.mjs';
import { linkWarnings, threeLink } from './three-link.mjs';

const defaultRequire = createRequire(import.meta.url);
const ENGINE_FOLDER = 'roamwright/esm'; // under vendor/, and beside a site's app folder

/**
 * Collects unique engine subpath specifiers (`roamwright/...`) from an esbuild import list.
 *
 * @param {Array<{ path: string }>} imports
 * @param {string} [prefix='roamwright/']
 * @returns {Set<string>}
 */
export function engineImports(imports, prefix = 'roamwright/') {
  return new Set(imports.map(i => i.path).filter(p => p.startsWith(prefix)));
}

/**
 * Reads the surviving engine export names imported by tree-shaken application outputs.
 * A namespace or dynamic import maps to `null`, signalling that the full subpath API must be kept.
 *
 * @param {Array<{ path: string, text: string }>} files Output files from the first tree-shaken esbuild pass.
 * @param {Record<string, { imports: Array<{ path: string, kind: string, external?: boolean }> }>} outputs Metafile outputs map.
 * @param {object} options
 * @param {(source: string, opts: object) => object} options.parse ESTree parser (e.g. `acorn.parse`).
 * @param {string} [options.prefix='roamwright/']
 * @returns {Map<string, Set<string> | null>}
 */
export function usedEngineExports(files, outputs, { parse, prefix = 'roamwright/' }) {
  const names = new Map();
  for (const file of files) {
    const output = outputs[relative(process.cwd(), file.path)];
    const engine = output.imports.filter(i => i.external && i.path.startsWith(prefix));
    if (!engine.length) continue;
    for (const i of engine) {
      if (i.kind === 'dynamic-import') names.set(i.path, null);
      else if (!names.has(i.path)) names.set(i.path, new Set());
    }
    for (const node of parse(file.text, { ecmaVersion: 'latest', sourceType: 'module' }).body) {
      const id = node.source?.value;
      const used = names.get(id);
      if (!used) continue;
      if (node.type === 'ExportAllDeclaration' || node.specifiers.some(s => s.type === 'ImportNamespaceSpecifier')) {
        names.set(id, null);
      } else {
        for (const s of node.specifiers) {
          used.add(s.type === 'ImportDefaultSpecifier' ? 'default' : (s.imported ?? s.local).name);
        }
      }
    }
  }
  return names;
}

/**
 * Bundles the locked `three` ESM entry point into `vendor/three/three.module.min.js` with esbuild
 * and copies its `LICENSE` alongside it.
 *
 * @param {object} esbuild esbuild module.
 * @param {object} [options]
 * @param {(specifier: string) => string} [options.resolveModule] Module resolver from the consumer root.
 * @param {string} [options.outDir='vendor/three']
 * @param {string} [options.target='es2022']
 * @returns {Promise<void>} Kept once both files are written.
 */
export async function buildThree(esbuild, { resolveModule = defaultRequire.resolve, outDir = 'vendor/three', target = 'es2022' } = {}) {
  const root = join(dirname(resolveModule('three')), '..');
  mkdirSync(outDir, { recursive: true });
  await esbuild.build({
    entryPoints: [join(root, 'build/three.module.js')],
    outfile: join(outDir, 'three.module.min.js'),
    bundle: true,
    format: 'esm',
    target,
    treeShaking: true,
    minify: true,
    legalComments: 'none',
    logLevel: 'silent',
  });
  copyFileSync(join(root, 'LICENSE'), join(outDir, 'LICENSE'));
}

/**
 * Removes stale engine bundles under `vendor/roamwright/` not listed in the current build manifest.
 *
 * @param {string[]} files Relative manifest paths (e.g. `roamwright/esm/<file>.js`).
 * @param {string} [vendorRoot='vendor/roamwright']
 */
export function pruneEngine(files, vendorRoot = 'vendor/roamwright') {
  const listed = new Set(files);
  for (const entry of readdirSync(vendorRoot, { withFileTypes: true })) {
    const folder = join(vendorRoot, entry.name);
    if (!entry.isDirectory()) continue;
    for (const name of readdirSync(folder)) {
      if (!listed.has(`roamwright/${entry.name}/${name}`)) rmSync(join(folder, name), { force: true });
    }
    if (!readdirSync(folder).length) rmSync(folder, { recursive: true });
  }
}

/**
 * A short name for a binding across files. It stays the same when a world adds another import, so unrelated files stay cached.
 * @param {string} id Engine subpath.
 * @param {string} name Its export.
 * @returns {string} A JavaScript identifier.
 */
export const exportName = (id, name) =>
  'm' +
  createHash('sha256')
    .update(id + '#' + name)
    .digest('base64url')
    .slice(0, 7)
    .replaceAll('-', '$');

async function linkEngineGroups({ directory, groups, shaders, revision, rollup, terser, resolveModule, threeUrl }) {
  const entryPrefix = 'engine-group:';
  const groupNames = [...groups.keys()];
  let chunkFor;
  const bundle = await rollup({
    input: Object.fromEntries(groupNames.map(group => [group, entryPrefix + group])),
    treeshake: 'recommended',
    makeAbsoluteExternalsRelative: false,
    onwarn: linkWarnings,
    plugins: [
      await threeLink(threeUrl, resolveModule),
      {
        name: 'engine-groups',
        resolveId(id, importer) {
          if (id.startsWith(entryPrefix)) return id;
          if (/^[\w@]/.test(id)) return resolveModule(id); // a package: the engine's own modules, or one of Three.js's addons
          if (importer && !importer.startsWith(entryPrefix)) return resolve(dirname(importer), id);
          return null;
        },
        load(id) {
          if (id.startsWith(entryPrefix)) return groups.get(id.slice(entryPrefix.length)).join('\n');
          if (shaders[id] !== undefined) return shaders[id];
          return readFileSync(id, 'utf8');
        },
        buildEnd() {
          // Give common modules one owner, with worker and page startup dependencies taking
          // precedence over optional groups. Optional chunks can then load in any order.
          const reachFrom = group => {
            const seen = new Set();
            const entry = entryPrefix + group;
            if (!groups.has(group)) return seen;
            const queue = [entry];
            while (queue.length) {
              const id = queue.pop();
              if (seen.has(id)) continue;
              seen.add(id);
              const info = this.getModuleInfo(id);
              if (!info) continue;
              for (const dep of info.importedIds) {
                if (!seen.has(dep)) queue.push(dep);
              }
            }
            return seen;
          };
          chunkFor = sharedChunks([...this.getModuleIds()].filter(isAbsolute), groupNames, reachFrom);
        },
      },
    ],
  });
  try {
    const { output } = await bundle.generate({
      format: 'esm',
      entryFileNames: '[name]-[hash].js',
      chunkFileNames: '[name]-[hash].js',
      hashCharacters: 'hex',
      hoistTransitiveImports: false,
      minifyInternalExports: false, // as in app-parts.mjs: one export more renames no other
      manualChunks: id => chunkFor.get(id),
      plugins: [
        minifiedChunks(
          terser,
          {
            ecma: 2022,
            module: true,
            compress: { passes: 2, module: true },
            mangle: { module: true },
            format: { comments: false, preamble: `/* Three.js r${revision} */` },
            maxWorkers: 2,
          },
          resolveModule,
        ),
      ],
    });
    mkdirSync(directory, { recursive: true });
    const files = new Set(output.map(chunk => chunk.fileName));
    const outputs = {};
    for (const chunk of output) {
      const file = join(directory, chunk.fileName);
      const entryPoint = chunk.facadeModuleId?.startsWith(entryPrefix) ? chunk.facadeModuleId : undefined;
      const imports = (paths, kind) =>
        paths.map(path => (files.has(path) ? { path: join(directory, path), kind } : { path, kind, external: true }));
      outputs[file] = {
        entryPoint,
        imports: [...imports(chunk.imports, 'import-statement'), ...imports(chunk.dynamicImports, 'dynamic-import')],
        three: chunk.importedBindings[threeUrl] ?? [],
      };
      writeFileSync(file, chunk.code);
    }
    return outputs;
  } finally {
    await bundle.close();
  }
}

/**
 * Bundles the tree-shaken Roamwright engine subpaths used by a world into grouped ESM files under
 * `vendor/roamwright/esm/`, returning an esbuild rewrite plugin and preload manifest. The folder does not name the engine's
 * version: each file is named by its content, so a release that changes nothing a world bundles leaves its page as it was.
 *
 * @param {object} esbuild esbuild module.
 * @param {object} options
 * @param {Set<string>} options.all All engine subpaths imported anywhere in the world.
 * @param {Map<string, Set<string> | null>} options.used Surviving export names per engine subpath.
 * @param {Set<string>} options.startup Engine subpaths required at page startup.
 * @param {Set<string>} options.workerStartup Engine subpaths required at worker startup.
 * @param {Set<string>} options.workerJobs Engine subpaths required by lazy worker jobs.
 * @param {Map<string, string> | null} [options.jobGroups=null] What only one job uses, with its group (`partitionJobEngine`).
 * @param {string} [options.threeFile] Shared Three.js module filename.
 * @param {Map<string, string> | null} [options.optionalGroups=null] Optional group names for non-startup, non-worker subpaths.
 * @param {Function | null} [options.rollup=null] Rollup's `rollup` function for DAG chunk linking (falls back to esbuild).
 * @param {Function | null} [options.terser=null] `@rollup/plugin-terser` factory paired with `rollup`.
 * @param {string | number} options.revision Three.js `REVISION` stamped into the bundle banner.
 * @param {(sources: Record<string, string>) => Record<string, string>} options.compactShaders Shader compactor callback.
 * @param {string[]} [options.cacheSources] Consumer scripts affecting the compactor; required to enable caching.
 * @param {(specifier: string) => string} [options.resolveModule] Module resolver from the consumer root.
 * @returns {Promise<{ plugin: object, manifest: { files: string[], preload: string[] }, staticFiles: Map<string, string[]>,
 *   outputs: object }>} `outputs`: each file with its imports and, when Rollup linked it, the Three.js exports it uses (`three`).
 */
export async function buildRoamwright(
  esbuild,
  {
    all,
    used,
    startup,
    workerStartup,
    workerJobs,
    jobGroups = null,
    threeFile = 'three.module.min.js',
    optionalGroups = null,
    rollup = null,
    terser = null,
    revision,
    compactShaders,
    cacheSources,
    resolveModule = defaultRequire.resolve,
  },
) {
  const threeUrl = '../../three/' + threeFile;
  const root = dirname(resolveModule('roamwright'));
  const directory = 'vendor/' + ENGINE_FOLDER;
  const modules = new Map(
    [...all].sort().map(id => [
      id,
      {
        id,
        group: engineGroup(id, { startup, workerStartup, workerJobs, jobGroups, optionalGroups }),
      },
    ]),
  );
  const discover = async () => {
    const sources = new Map([...modules.values()].map(m => [resolveModule(m.id), m]));
    const api = await esbuild.build({
      entryPoints: [...sources.keys()],
      outdir: directory,
      format: 'esm',
      bundle: true,
      external: ['three'],
      metafile: true,
      write: false,
    });
    const shaderSources = {};
    for (const input of Object.keys(api.metafile.inputs)) {
      const source = readFileSync(input, 'utf8');
      if (source.includes('/* glsl */')) {
        shaderSources[resolve(input)] = source.replaceAll(/\/\* glsl \*\/\s*`/g, '`/* glsl */');
      }
    }
    const shaders = compactShaders(shaderSources);
    const groups = new Map(),
      aliases = new Set();
    for (const output of Object.values(api.metafile.outputs)) {
      const module = sources.get(resolve(output.entryPoint));
      const required = used.get(module.id);
      module.names = required === null ? output.exports : output.exports.filter(name => required?.has(name));
      if (!groups.has(module.group)) groups.set(module.group, []);
      const list = module.names
        .map(name => {
          const alias = exportName(module.id, name);
          if (aliases.has(alias)) throw new Error(`Duplicate engine export name for ${module.id}#${name}`);
          aliases.add(alias);
          return `${name} as ${alias}`;
        })
        .join(', ');
      groups.get(module.group).push(`export { ${list} } from ${JSON.stringify(module.id)};`);
    }
    return { groups, shaders };
  };
  const moduleNames = () => Object.fromEntries([...modules].map(([id, module]) => [id, module.names]));
  let outputs;
  if (rollup && terser) {
    const cached = await cachedStage({
      name: 'engine-link',
      sources: [
        ...filesUnder(
          join(root, 'index.js'),
          join(root, 'geometry'),
          join(root, 'math'),
          join(root, 'motion'),
          join(root, 'rendering'),
          join(root, 'runtime'),
        ),
        manifestOf(root),
        ...(cacheSources ?? []),
      ],
      options: {
        directory,
        revision,
        threeUrl,
        all: [...all].sort(),
        used: Object.fromEntries([...used].map(([id, names]) => [id, names === null ? null : [...names].sort()])),
        startup: [...startup].sort(),
        workerStartup: [...workerStartup].sort(),
        workerJobs: [...workerJobs].sort(),
        jobGroups: Object.fromEntries(jobGroups ?? []),
        optionalGroups: Object.fromEntries(optionalGroups ?? []),
      },
      resolveModule,
      cacheRoot: cacheSources === undefined ? null : undefined,
      build: async () => {
        const { groups, shaders } = await discover();
        const outputs = await linkEngineGroups({ directory, groups, shaders, revision, rollup, terser, resolveModule, threeUrl });
        return { value: { outputs, names: moduleNames() }, files: Object.keys(outputs) };
      },
    });
    outputs = cached.value.outputs;
    for (const [id, names] of Object.entries(cached.value.names)) modules.get(id).names = names;
  } else {
    const { groups, shaders } = await discover();
    outputs = (
      await esbuild.build({
        entryPoints: [...groups.keys()].map(group => ({ in: 'engine-group:' + group, out: group })),
        outdir: directory,
        entryNames: '[name]-[hash]',
        chunkNames: 'shared-[hash]',
        banner: { js: `/* Three.js r${revision} */` },
        format: 'esm',
        target: 'es2022',
        bundle: true,
        splitting: true,
        treeShaking: true,
        minify: true,
        legalComments: 'none',
        metafile: true,
        plugins: [
          {
            name: 'engine-groups',
            setup(build) {
              build.onLoad({ filter: /\.js$/ }, args => (shaders[args.path] === undefined ? undefined : { contents: shaders[args.path] }));
              build.onResolve({ filter: /^engine-group:/ }, args => ({
                path: args.path.slice('engine-group:'.length),
                namespace: 'engine-group',
              }));
              build.onLoad({ filter: /.*/, namespace: 'engine-group' }, args => ({
                contents: groups.get(args.path).join('\n'),
                resolveDir: root,
              }));
              build.onResolve({ filter: /^three$/ }, () => ({ path: threeUrl, external: true }));
            },
          },
        ],
      })
    ).metafile.outputs;
  }
  const entries = new Map();
  for (const [file, output] of Object.entries(outputs)) {
    if (output.entryPoint) entries.set(output.entryPoint.slice('engine-group:'.length), file);
  }
  const plugin = {
    name: 'self-hosted-roamwright',
    setup(build) {
      build.onResolve({ filter: /^roamwright\// }, ({ path }) => ({ path, namespace: 'engine-api' }));
      build.onLoad({ filter: /.*/, namespace: 'engine-api' }, ({ path }) => {
        const m = modules.get(path);
        const list = m.names.map(name => `${exportName(m.id, name)} as ${name}`).join(', ');
        return { contents: `export { ${list} } from "engine-asset:${m.group}";` };
      });
      build.onResolve({ filter: /^engine-asset:/ }, ({ path }) => ({
        path: '../' + entries.get(path.slice('engine-asset:'.length)),
        external: true,
      }));
    },
  };
  const preloadRoots = [...startup].map(id => entries.get(modules.get(id).group));
  const preload = walkReach(outputs, preloadRoots, { kinds: ['import-statement'] });
  const paths = files => [...files].map(f => ENGINE_FOLDER + '/' + basename(f)).sort();
  const staticFiles = new Map(
    Object.keys(outputs).map(file => ['../' + file, paths(walkReach(outputs, [file], { kinds: ['import-statement'] }))]),
  );
  return { plugin, manifest: { files: paths(Object.keys(outputs)), preload: paths(preload) }, staticFiles, outputs };
}
