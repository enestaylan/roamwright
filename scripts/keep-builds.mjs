// Retains recent deployed builds alongside a newly generated static site so tabs opened before
// a deployment can still fetch lazy chunks, older engine bundles, and older Three.js folders.
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { walkFilesAsync } from './module-graph.mjs';

const DEFAULT_LEGACY_ADDONS = [
  'postprocessing/EffectComposer.js',
  'postprocessing/MaskPass.js',
  'postprocessing/Pass.js',
  'postprocessing/ShaderPass.js',
  'shaders/CopyShader.js',
];

async function fetchAsset(url, kind, tries = 3) {
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (res.status === 404) tries = 1;
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return kind === 'json' ? await res.json() : Buffer.from(await res.arrayBuffer());
  } catch (e) {
    if (tries <= 1) throw e;
    await new Promise(r => setTimeout(r, 500));
    return fetchAsset(url, kind, tries - 1);
  }
}

// removes every file under `dir` this run did not retain, and every folder left empty; true when `dir` is left empty
async function prune(cache, dir, retained) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  let left = 0;
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory() ? await prune(cache, full, retained) : !retained.has(relative(cache, full))) {
      await rm(full, { recursive: true, force: true });
    } else left++;
  }
  return left === 0;
}

/**
 * Writes `app-<current>/files.json` and `builds.json`, copying recent prior builds' runtime files,
 * engine modules, and older Three.js bundles from `live` into `folder`.
 *
 * @param {object} config
 * @param {string} config.folder Newly built site subfolder (e.g. `.site/world`).
 * @param {string} config.live Live site base URL corresponding to `folder`.
 * @param {boolean} [config.requireCurrent=false] Fail if the currently live build cannot be retained completely.
 * @param {number} [config.keep=4] Maximum prior builds retained besides the new one.
 * @param {number} [config.keepHours=24] Maximum age (hours since replacement) of older builds.
 * @param {number} [config.concurrency=16] Parallel asset fetches.
 * @param {string[]} [config.legacyAddons] Legacy r170 addon paths retained when an old bundle references `three/addons/`.
 * @param {Function} [config.fetcher] Optional fetch override for testing.
 * @param {string} [config.cache] Folder keeping the retained files between runs: every retained path names immutable bytes
 *   (a build's own folder, an engine version, a Three.js release), so one fetched once is read from here after. The new
 *   build's own files go in too (the next run retains it first), and the folder is pruned to what this run retained.
 *   Without it every run fetches every file again (thousands: 13 s of each publish).
 * @returns {Promise<{ current: string, kept: object[] }>}
 */
export async function retainBuilds({
  folder,
  live,
  requireCurrent = false,
  keep = 4,
  keepHours = 24,
  concurrency = 16,
  legacyAddons = DEFAULT_LEGACY_ADDONS,
  fetcher = fetchAsset,
  cache,
}) {
  const base = live.endsWith('/') ? live : live + '/';
  // a retained file's bytes: from the cache when an earlier run fetched them, else fetched (and cached)
  const retained = new Set();
  const asset = async name => {
    if (!cache) return fetcher(base + name);
    retained.add(name);
    const at = join(cache, name);
    try {
      return await readFile(at);
    } catch {
      const bytes = await fetcher(base + name);
      await mkdir(dirname(at), { recursive: true });
      await writeFile(at, bytes);
      return bytes;
    }
  };
  const current = JSON.parse(await readFile(join(folder, 'version.json'), 'utf8')).build;
  const own = join(folder, `app-${current}`);
  await writeFile(join(own, 'files.json'), JSON.stringify((await walkFilesAsync(own)).map(f => relative(own, f))));

  let previous = null;
  if (requireCurrent) {
    previous = (await fetcher(base + 'version.json', 'json')).build;
    if (!/^[a-f0-9]{10}$/.test(previous)) throw new Error('keep-builds: the live build identifier is missing or invalid');
  }

  let earlier = [];
  try {
    earlier = (await fetcher(base + 'builds.json', 'json')).builds ?? [];
  } catch (e) {
    if (requireCurrent) throw new Error('keep-builds: the live build list is unavailable', { cause: e });
    console.log(`keep-builds: no list of builds at the live site (${e.message})`);
  }
  if (requireCurrent && earlier[0]?.hash !== previous) {
    throw new Error('keep-builds: the live version and build list disagree');
  }
  if (requireCurrent && (!Array.isArray(earlier[0].engineFiles) || !earlier[0].engineFiles.length)) {
    throw new Error('keep-builds: the live build has no engine asset list');
  }

  const engineFiles = (await walkFilesAsync(join(folder, 'roamwright'))).map(file => relative(folder, file)).sort();
  const availableEngine = new Set(engineFiles);
  const availableThree = new Set();
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^three-r\d+$/.test(entry.name)) continue;
    for (const file of await readdir(join(folder, entry.name))) availableThree.add(entry.name + '/' + file);
  }
  let availableLegacyAddons = false;

  async function keepBuild({ hash, engineFiles: oldEngine = [] }) {
    if (!/^[a-f0-9]{10}$/.test(hash)) throw new Error('Invalid retained build identifier');
    const files = await fetcher(`${base}app-${hash}/files.json`, 'json');
    if (
      !Array.isArray(files) ||
      !files.includes('main.js') ||
      !files.includes('app.css') ||
      files.some(name => !/^[\w.-]+$/.test(name) || name === '.' || name === '..')
    ) {
      throw new Error('Invalid retained build assets');
    }
    const runtimeFiles = files.filter(name => name !== 'roamwright.json' && name !== 'parts.json');
    const queue = [...runtimeFiles, 'files.json'].map(name => `app-${hash}/${name}`);
    for (const p of oldEngine) {
      if (!/^roamwright\/[\w.+-]+\/[\w-]+\.js$/.test(p)) throw new Error('Invalid engine asset: ' + p);
      if (!availableEngine.has(p)) queue.push(p);
    }
    const queuedThree = new Set();
    let needsLegacyAddons = false;
    const worker = async () => {
      for (let name; (name = queue.shift()); ) {
        const to = join(folder, name);
        await mkdir(dirname(to), { recursive: true });
        const bytes = await asset(name);
        if (name.endsWith('.js') && !name.startsWith('three-r')) {
          const text = bytes.toString('utf8');
          for (const match of text.matchAll(/\b(three-r\d+)\/(three(?:\.module|-[0-9a-f]{16})\.min\.js)\b/g)) {
            for (const file of [match[0], match[1] + '/LICENSE']) {
              if (availableThree.has(file) || queuedThree.has(file)) continue;
              queuedThree.add(file);
              queue.push(file);
            }
          }
          if (text.includes('three/addons/')) needsLegacyAddons = true;
        }
        await writeFile(to, bytes);
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    if (needsLegacyAddons && !availableLegacyAddons) {
      availableLegacyAddons = true;
      await Promise.all(
        legacyAddons.map(async rel => {
          const p = `three-r170/addons/${rel}`;
          const to = join(folder, p);
          await mkdir(dirname(to), { recursive: true });
          await writeFile(to, await asset(p));
        }),
      );
    }
    for (const file of queuedThree) availableThree.add(file);
    for (const p of oldEngine) availableEngine.add(p);
    return files.length;
  }

  const now = Date.now();
  const kept = [{ hash: current, at: now, engineFiles }];
  let replacedAt = now;
  for (const b of earlier) {
    if (kept.length > keep || now - replacedAt > keepHours * 3600e3) break;
    if (b.hash === current) continue;
    replacedAt = b.at;
    try {
      const n = await keepBuild(b);
      kept.push(b);
      console.log(`keep-builds: kept app-${b.hash} (${n} files)`);
    } catch (e) {
      if (b.hash === previous) throw new Error(`keep-builds: could not retain the live build app-${previous}`, { cause: e });
      console.log(`keep-builds: could not keep app-${b.hash} (${e.message})`);
    }
  }
  if (requireCurrent && (await fetcher(base + 'version.json', 'json')).build !== previous) {
    throw new Error('keep-builds: the live build changed while its assets were copied');
  }
  await writeFile(join(folder, 'builds.json'), JSON.stringify({ builds: kept }));
  if (cache) {
    // the build going live now is the one the next run retains first: its bytes are these very files
    const own = [...(await walkFilesAsync(join(folder, `app-${current}`))).map(file => relative(folder, file)), ...engineFiles];
    await Promise.all(
      own.map(async name => {
        retained.add(name);
        await mkdir(dirname(join(cache, name)), { recursive: true });
        await copyFile(join(folder, name), join(cache, name));
      }),
    );
    await prune(cache, cache, retained);
  }
  return { current, kept };
}
