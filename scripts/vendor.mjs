// Self-hosted Three.js and Roamwright engine vendor bundling helpers.
// Bundles the locked Three.js core module and tree-shaken Roamwright groups (engine, worker, jobs, optional)
// into `vendor/` so a world update can reuse cached engine and Three.js bundles across deployments.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { cachedStage, filesUnder, manifestOf } from './build-cache.mjs';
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

// Convoys and nearby set dressing can load together during arrival. Give their
// builders one request even when they are also used by scenes or interiors.
const ARRIVAL_BUILDERS = new Set([
  'animal-bearing.js',
  'camp-layout.js',
  'cavern-rock.js',
  'flier-company.js',
  'ground-drape.js',
  'host-muster.js',
  'lathed-vessel.js',
  'planked-floor.js',
  'rock-sheets.js',
  'ruins-fittings.js',
  'ruins-masonry.js',
  'ruins-walls.js',
  'scatter-instances.js',
  'still-pool.js',
  'troop-director.js',
  'troop-mounts.js',
  'troop-standards.js',
  'vehicle-train.js',
  'wagon-camp.js',
]);

// The small animals: bodies, how each moves, and the crowds of them.
const SMALL_ANIMALS =
  /^(hide-(tags|builder|colours)|fish-(sculpt|breeds|body|swim|figure|shoal)|shoal-swim|arthropod-parts|spider-body|crab-body|insect-(body|flight|swarm)|winged-insects|flier-rows|scale-winged|skin-flier|scorpion(-gait|-figure)?|serpent-(body|path|crowd)|toad-(body|pose|figure)|lizard-body|wall-lizards|seal-body|speck-body|crawler-(legs|pack)|crowd-motion|(moving|walker|resting)-crowd|thrown-water)\.js$/;

// What a title opens over no land. What they share is a file of their own: with the rest, it would bring the scenes' builders along.
const TITLE_GROUPS = ['optional-lazy-graph', 'optional-lazy-map', 'optional-lazy-pages'];

function lazyEngineGroup(id) {
  const name = basename(id);
  if (name === 'quay-masonry.js' || name === 'harbour-gangway.js') return 'optional-lazy-harbour';
  if (ARRIVAL_BUILDERS.has(name)) return 'optional-lazy-arrival';
  if (name.startsWith('room-') || name === 'interior-bake.js' || name === 'bedding.js') {
    return 'optional-lazy-interiors';
  }
  if (
    name.startsWith('flier-') ||
    SMALL_ANIMALS.test(name) ||
    name === 'plated-body.js' ||
    name === 'cliff-sheets.js' ||
    /^quadruped(-gaits|-legs|-rig)?\.js$/.test(name) ||
    name === 'plant-roots.js'
  ) {
    return 'optional-lazy-wildlife';
  }
  if (name === 'perf-probe.js' || name === 'part-costs.js') return 'optional-lazy-diagnostics';
  if (/^roamwright\/[^/]+\/maps\//.test(id)) return 'optional-lazy-map';
  if (/^(graph|ties)(-|\.js$)/.test(name)) return 'optional-lazy-graph';
  if (/^roamwright\/runtime\/(?:films\/film-list|graph\/|search\/|wiki\/)/.test(id)) return 'optional-lazy-pages';
  return 'optional-lazy-scenes';
}

/**
 * Assigns non-startup, non-worker engine subpaths into optional vendor groups:
 * - `optional-land-<i>`: reached solely by land `i` and imported statically by it
 * - `optional`: statically imported by a land and shared across more than one land
 * - `optional-lazy-*`: dynamically reached features, grouped by subsystem (`-map`, `-graph` and `-pages`: what a title opens over no land)
 *
 * What a land and the jobs of a worker both build with becomes `optional-work` (scripts/bundle.mjs).
 *
 * @param {Iterable<string>} all All engine subpaths imported by the world.
 * @param {object} [options]
 * @param {Set<string>} [options.excluded] Engine subpaths already assigned to the `worker`, `jobs`, `work` or `engine` group.
 * @param {Array<Set<string>>} [options.lands=[]] Per-land full engine subpath sets (static + dynamic reach).
 * @param {Array<Set<string>>} [options.staticLands] Per-land static engine subpath sets (defaults to `lands`).
 * @returns {Map<string, string>} Map from engine subpath to optional vendor group name.
 */
export function partitionOptionalEngine(all, { excluded = new Set(), lands = [], staticLands = lands } = {}) {
  const groups = new Map();
  for (const id of all) {
    if (excluded.has(id)) continue;
    let fullCount = 0;
    let staticCount = 0;
    let firstStaticLand = -1;
    for (let i = 0; i < lands.length; i++) {
      if (lands[i].has(id)) fullCount++;
    }
    for (let i = 0; i < staticLands.length; i++) {
      if (staticLands[i].has(id)) {
        if (firstStaticLand < 0) firstStaticLand = i;
        staticCount++;
      }
    }
    if (staticCount === 1 && fullCount === 1) groups.set(id, `optional-land-${firstStaticLand}`);
    else if (staticCount > 0) groups.set(id, 'optional');
    else groups.set(id, lazyEngineGroup(id));
  }
  return groups;
}

/**
 * The subpaths only one of a worker's jobs builds with, each with the file of that job (`work-<the job's script>`): who asks for one job
 * does not read what the others need.
 *
 * @param {Map<string, Set<string>>} jobs Engine subpaths of each job, by the path of its script.
 * @returns {Map<string, string>} From engine subpath to the name of its group; what two or more jobs use is not in it.
 */
export function partitionJobEngine(jobs) {
  const groups = new Map(),
    shared = new Set();
  for (const [script, ids] of jobs)
    for (const id of ids) {
      if (groups.has(id)) shared.add(id);
      groups.set(id, `work-${basename(script, '.js')}`);
    }
  for (const id of shared) groups.delete(id);
  return groups;
}

/**
 * The file of the engine a subpath goes to. What a worker's job names is `jobs` when the page starts with it too. When it does not, it is
 * the job's own file if one job alone has it, and `work` if more have: the page's first script then does without all that only the jobs
 * build with.
 *
 * @param {string} id Engine subpath.
 * @param {object} options What `buildRoamwright` is told of the same names.
 * @param {Set<string>} options.startup Engine subpaths required at page startup.
 * @param {Set<string>} options.workerStartup Engine subpaths required at worker startup.
 * @param {Set<string>} options.workerJobs Engine subpaths required by lazy worker jobs.
 * @param {Map<string, string> | null} [options.jobGroups=null] What only one job uses (`partitionJobEngine`).
 * @param {Map<string, string> | null} [options.optionalGroups=null] Optional group names for the rest.
 * @returns {string} The group's name.
 */
export function engineGroup(id, { startup, workerStartup, workerJobs, jobGroups = null, optionalGroups = null }) {
  if (workerStartup.has(id)) return 'worker';
  if (workerJobs.has(id)) return startup.has(id) ? 'jobs' : (jobGroups?.get(id) ?? 'work');
  return startup.has(id) ? 'engine' : (optionalGroups?.get(id) ?? 'optional');
}

/**
 * What stands before an engine module's exports where many modules share a file: the module's own, whatever others the world uses. By
 * their places in a list, one module more gave all after it, and every file that imports them, other names.
 *
 * @param {string} id Engine subpath.
 * @returns {string}
 */
export const exportPrefix = id => `m${createHash('sha256').update(id).digest('hex').slice(0, 5)}_`;

async function linkEngineGroups({ directory, groups, shaders, revision, rollup, terser, resolveModule, threeUrl }) {
  const entryPrefix = 'engine-group:';
  const groupNames = [...groups.keys()];
  const optionalNames = groupNames.filter(name => name.startsWith('optional'));
  const workNames = groupNames.filter(name => name === 'work' || name.startsWith('work-'));
  const chunkFor = new Map();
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
          const inWorker = reachFrom('worker');
          const inJobs = reachFrom('jobs');
          // (what lands share with the jobs is theirs too: what the start has of it goes to the file the workers read anyway)
          const inWorks = [...workNames, 'optional-work'].map(name => ({ name, has: reachFrom(name) }));
          const inEngine = reachFrom('engine');
          const inOptional = optionalNames.map(name => ({ name, has: reachFrom(name) }));
          for (const id of this.getModuleIds()) {
            if (!isAbsolute(id)) continue; // a group's entry, or Three.js
            const isW = inWorker.has(id);
            const isJ = inJobs.has(id);
            const isE = inEngine.has(id);
            const works = inWorks.filter(({ has }) => has.has(id));
            const isK = works.length > 0;
            const optional = inOptional.filter(({ has }) => has.has(id));
            const optCount = optional.length;
            if (isW && (isJ || isE || isK || optCount > 0)) chunkFor.set(id, 'shared-worker');
            else if (!isW && ((isJ && (isE || isK || optCount > 0)) || (isE && isK))) chunkFor.set(id, 'shared-jobs');
            else if (!isW && !isJ && isE && optCount > 0) chunkFor.set(id, 'shared-engine');
            else if (!isW && !isJ && !isE && isK && optCount > 0) {
              // What one job alone shares with the page is that job's; none of the others, nor a page that asks for theirs, reads it.
              const [only, another] = works;
              chunkFor.set(id, another || !only.name.startsWith('work-') ? 'shared-work' : `shared-${only.name}`);
            } else if (!isW && !isJ && !isE && works.length > 1) chunkFor.set(id, 'common-work');
            else if (!isW && !isJ && !isE && !isK && optCount > 1)
              chunkFor.set(id, optional.every(({ name }) => TITLE_GROUPS.includes(name)) ? 'shared-pages' : 'shared-optional');
          }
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
        prefix: exportPrefix(id),
        group: engineGroup(id, { startup, workerStartup, workerJobs, jobGroups, optionalGroups }),
      },
    ]),
  );
  if (new Set([...modules.values()].map(({ prefix }) => prefix)).size < modules.size) throw new Error('two engine modules have one prefix');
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
    const groups = new Map();
    for (const output of Object.values(api.metafile.outputs)) {
      const m = sources.get(resolve(output.entryPoint));
      const required = used.get(m.id);
      m.names = required === null ? output.exports : output.exports.filter(name => required?.has(name));
      if (!groups.has(m.group)) groups.set(m.group, []);
      const list = m.names.map(name => `${name} as ${m.prefix}${name}`).join(', ');
      groups.get(m.group).push(`export { ${list} } from ${JSON.stringify(m.id)};`);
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
        const list = m.names.map(name => `${m.prefix}${name} as ${name}`).join(', ');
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
