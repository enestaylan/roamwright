/**
 * Keeps what a slow step of a build gave, and gives it back while nothing it was made from has changed.
 * @module
 */

// Content-addressed storage for deterministic application bundle stages.
// Entries live in the consumer's shared Git directory so every worktree can reuse them, each one file whatever its stage wrote:
// a line of JSON (the stage's value, and each output's path, size and hash), then the outputs' bytes.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE_FORMAT = 2;
const MAX_ENTRIES = 20;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
// not the engine's own version: its scripts and modules are keyed by their text, and a release that changes none keeps every stage
const TOOL_PACKAGES = ['rollup', 'terser', '@rollup/plugin-terser', 'esbuild', 'three'];
const BUNDLER_SCRIPTS = [
  'app-parts.mjs',
  'browser-scripts.mjs',
  'build-cache.mjs',
  'bundle.mjs',
  'default-param-guard.mjs',
  'engine-groups.mjs',
  'minified-chunks.mjs',
  'module-graph.mjs',
  'three-link.mjs',
  'vendor.mjs',
];

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .filter(key => value[key] !== undefined)
      .sort()
      .map(key => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * The version of an installed package.
 *
 * @param {(specifier: string) => string} resolveModule Consumer module resolver.
 * @param {string} name The package.
 * @returns {string} Its version.
 */
export function packageVersion(resolveModule, name) {
  let directory = dirname(resolveModule(name));
  while (true) {
    const file = join(directory, 'package.json');
    if (existsSync(file)) {
      const manifest = JSON.parse(readFileSync(file, 'utf8'));
      if (manifest.name === name) return manifest.version;
    }
    const parent = dirname(directory);
    if (parent === directory) throw new Error(`Cannot find ${name}'s package.json from ${resolveModule(name)}`);
    directory = parent;
  }
}

function sourceName(path, cwd) {
  return relative(cwd, path).split(sep).join('/') || '.';
}

function outputPath(cwd, path) {
  if (isAbsolute(path)) throw new Error(`Cache output path must be relative: ${path}`);
  const root = resolve(cwd);
  const output = resolve(root, path);
  if (!output.startsWith(root + sep)) throw new Error(`Cache output path leaves the build tree: ${path}`);
  return output;
}

function readEntry(entry, cwd) {
  try {
    const stored = readFileSync(entry);
    let end = stored.indexOf('\n') + 1;
    const manifest = JSON.parse(stored.subarray(0, end).toString());
    const files = manifest.files.map(file => {
      outputPath(cwd, file.path);
      const bytes = stored.subarray(end, (end += file.size));
      const hash = createHash('sha256').update(bytes).digest('hex');
      if (hash !== file.sha256) return null;
      return { path: file.path, bytes };
    });
    if (files.some(file => file === null)) return null;
    return { value: manifest.value, files };
  } catch {
    return null;
  }
}

function prune(stageRoot) {
  const now = Date.now();
  const entries = [];
  for (const name of readdirSync(stageRoot)) {
    if (!/^[0-9a-f]{64}$/.test(name)) continue;
    const path = join(stageRoot, name);
    try {
      entries.push({ path, modified: statSync(path).mtimeMs });
    } catch {
      // Another builder may prune this entry between listing and reading it.
    }
  }
  entries.sort((a, b) => b.modified - a.modified);
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    if (index >= MAX_ENTRIES || now - entry.modified > MAX_AGE_MS) rmSync(entry.path, { recursive: true, force: true });
  }
}

/**
 * Finds the shared bundle-cache directory for a source checkout.
 *
 * @param {string} [cwd=process.cwd()] Consumer repository root.
 * @returns {string | null} Cache directory, or null outside a Git checkout.
 */
export function bundleCacheRoot(cwd = process.cwd()) {
  if (process.env.BUNDLE_CACHE_DIR) return resolve(cwd, process.env.BUNDLE_CACHE_DIR);
  try {
    const gitDirectory = execFileSync('git', ['rev-parse', '--git-common-dir'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return resolve(cwd, gitDirectory, 'build-cache');
  } catch {
    return null;
  }
}

/**
 * The engine's own package.json as a stage's source, without the version each release counts up.
 *
 * @param {string} root The engine's folder.
 * @returns {{ path: string, contents: string }} The source for cachedStage.
 */
export function manifestOf(root) {
  const path = join(root, 'package.json');
  return { path, contents: JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), version: undefined }) };
}

/**
 * Lists files under the given files or directories in stable order.
 *
 * @param {...string} paths Files or directory trees to list.
 * @returns {string[]} Absolute file paths.
 */
export function filesUnder(...paths) {
  const files = [];
  const visit = path => {
    const absolute = resolve(path);
    if (!existsSync(absolute)) return;
    if (statSync(absolute).isFile()) {
      files.push(absolute);
      return;
    }
    for (const entry of readdirSync(absolute)) visit(join(absolute, entry));
  };
  for (const path of paths) visit(path);
  return [...new Set(files)].sort();
}

/**
 * Runs a deterministic bundle stage or restores its files from a content-addressed cache.
 * The builder writes its output files and returns `{ value, files }`; `value` must be JSON-serializable
 * and each file must be a relative path inside `cwd`. Sources are paths or `{ path, contents, name? }` objects.
 *
 * @param {object} stage
 * @param {string} stage.name Short stage name used as its cache folder.
 * @param {Array<string | { path: string, contents?: string | Buffer, name?: string }>} [stage.sources=[]]
 * @param {object} [stage.options={}] JSON-serializable stage options.
 * @param {object} [stage.versions={}] Additional tool versions.
 * @param {(specifier: string) => string} [stage.resolveModule] Consumer resolver used to include bundler versions.
 * @param {string[]} [stage.scripts=[]] Additional scripts whose text affects the stage.
 * @param {string} [stage.cwd=process.cwd()] Build root.
 * @param {string | null} [stage.cacheRoot] Cache root; defaults to the shared Git cache.
 * @param {() => Promise<{ value: any, files: string[] }>} stage.build Cold builder.
 * @returns {Promise<{ value: any, hit: boolean, key: string }>}
 */
export async function cachedStage({
  name,
  sources = [],
  options = {},
  versions = {},
  resolveModule,
  scripts = [],
  cwd = process.cwd(),
  cacheRoot,
  build,
}) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid bundle cache stage name: ${name}`);
  const root = cacheRoot === undefined ? bundleCacheRoot(cwd) : cacheRoot;
  if (process.env.BUNDLE_CACHE === '0' || root === null) {
    const result = await build();
    return { ...result, hit: false, key: '' };
  }

  const allSources = [
    ...sources,
    ...scripts,
    ...BUNDLER_SCRIPTS.map(file => ({
      path: fileURLToPath(new URL(file, import.meta.url)),
      name: `roamwright/scripts/${file}`,
    })),
  ];
  const keyedSources = allSources.map(source => {
    const path = resolve(cwd, typeof source === 'string' ? source : source.path);
    return {
      name: typeof source === 'object' && source.name ? source.name : sourceName(path, cwd),
      contents: typeof source === 'object' && source.contents !== undefined ? source.contents : readFileSync(path),
    };
  });
  keyedSources.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const allVersions = { ...versions };
  if (resolveModule) {
    for (const packageName of TOOL_PACKAGES) allVersions[packageName] = packageVersion(resolveModule, packageName);
  }
  const hash = createHash('sha256');
  hash.update(`bundle-cache-${CACHE_FORMAT}\0${name}\0${canonical(options)}\0${canonical(allVersions)}\0`);
  for (const source of keyedSources) {
    hash.update(source.name);
    hash.update('\0');
    hash.update(source.contents);
    hash.update('\0');
  }
  const key = hash.digest('hex');
  const stageRoot = join(root, name);
  const entry = join(stageRoot, key);
  const cached = readEntry(entry, cwd);
  if (cached) {
    for (const file of cached.files) {
      const output = outputPath(cwd, file.path);
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, file.bytes);
    }
    try {
      utimesSync(entry, new Date(), new Date());
    } catch {
      // A concurrent prune only loses reuse; the restored output is already complete.
    }
    prune(stageRoot);
    if (process.env.BUNDLE_TIMES === '1') console.error(`bundle cache ${name}: hit ${key.slice(0, 12)}`);
    return { value: cached.value, hit: true, key };
  }

  const { value, files } = await build();
  const storedFiles = [...new Set(files)].sort().map(path => ({ path, bytes: readFileSync(outputPath(cwd, path)) }));
  mkdirSync(stageRoot, { recursive: true });
  const temporary = join(stageRoot, `.incoming-${randomUUID()}`);
  try {
    const manifestFiles = storedFiles.map(({ path, bytes }) => ({
      path,
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }));
    const line = JSON.stringify({ value, files: manifestFiles }) + '\n';
    writeFileSync(temporary, Buffer.concat([Buffer.from(line), ...storedFiles.map(file => file.bytes)]));
    renameSync(temporary, entry);
  } finally {
    rmSync(temporary, { force: true });
  }
  prune(stageRoot);
  if (process.env.BUNDLE_TIMES === '1') console.error(`bundle cache ${name}: store ${key.slice(0, 12)}`);
  return { value, hit: false, key };
}
