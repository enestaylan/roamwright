// Retains recent deployed builds alongside a newly generated static site so tabs opened before
// a deployment can still fetch lazy chunks, older engine bundles, and older Three.js folders.
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { walkFilesAsync } from './module-graph.mjs';

/** A folder of a site whose files are named by their content (or their release): what one address holds never changes. */
const LASTING = /^(?:parts|roamwright|three-r\d+)$/;
const LASTING_FILE = /^(?:parts|roamwright\/[\w.+-]+|three-r\d+)\/[\w.%-]+$/;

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

/** What a site's folder holds in its lasting folders, by path. */
async function lastingFiles(folder) {
  const found = [];
  for (const entry of await readdir(folder, { withFileTypes: true }))
    if (entry.isDirectory() && LASTING.test(entry.name))
      for (const file of await walkFilesAsync(join(folder, entry.name))) found.push(relative(folder, file).split('\\').join('/'));
  return found.sort();
}

/**
 * Writes `builds.json`, the files of each build kept, and copies those of the recent earlier builds that the new one lacks from `live`
 * into `folder`. All builds share their folders (`parts/`, the engine's, Three.js), so a file many builds use is there once. That list is
 * also what takes a file away: the site is written anew each time, and a part that no kept build names is not copied into it.
 *
 * @param {object} config
 * @param {string} config.folder Newly built site subfolder (e.g. `.site/world`).
 * @param {string} config.live Live site base URL corresponding to `folder`.
 * @param {boolean} [config.requireCurrent=false] Fail if the currently live build cannot be retained completely.
 * @param {number} [config.keep=4] Maximum prior builds retained besides the new one.
 * @param {number} [config.keepHours=24] Maximum age (hours since replacement) of older builds.
 * @param {number} [config.concurrency=16] Parallel asset fetches.
 * @param {Function} [config.fetcher] Optional fetch override for testing.
 * @param {string} [config.cache] Folder keeping the retained files between runs: every retained path names immutable bytes, so one
 *   fetched once is read from here after. The new build's own files go in too (the next run retains it first), and the folder is pruned to
 *   what this run retained. Without it every run fetches every file again (thousands: 13 s of each publish).
 * @returns {Promise<{ current: string, kept: { hash: string, at: number, files: string[] }[] }>}
 */
export async function retainBuilds({
  folder,
  live,
  requireCurrent = false,
  keep = 4,
  keepHours = 24,
  concurrency = 16,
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

  const own = await lastingFiles(folder);
  const there = new Set(own);

  // The files of a build the live site has. One from before all builds shared their folders lies in `app-<build>/` with a list there, and
  // names its engine files alone: of Three.js it says nothing, so what its scripts import is added as they are read (`keepBuild`).
  async function filesOf({ hash, files, engineFiles = [] }) {
    if (!/^[a-f0-9]{10}$/.test(hash)) throw new Error('Invalid retained build identifier');
    if (files) {
      if (!Array.isArray(files) || !files.length || files.some(name => !LASTING_FILE.test(name) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(name)))
        throw new Error('Invalid retained build assets');
      return { files, foldered: false };
    }
    const names = await fetcher(`${base}app-${hash}/files.json`, 'json');
    if (!Array.isArray(names) || !names.includes('main.js') || names.some(name => !/^[\w.-]+$/.test(name) || /^\.{1,2}$/.test(name)))
      throw new Error('Invalid retained build assets');
    const old = [...names, 'files.json'].map(name => `app-${hash}/${name}`);
    if (engineFiles.some(name => !LASTING_FILE.test(name))) throw new Error('Invalid engine asset');
    return { files: [...old, ...engineFiles], foldered: true };
  }

  async function keepBuild(build) {
    const { files, foldered } = await filesOf(build);
    const queue = files.filter(name => !there.has(name));
    const queued = new Set(queue);
    const worker = async () => {
      for (let name; (name = queue.shift()); ) {
        const to = join(folder, name);
        await mkdir(dirname(to), { recursive: true });
        const bytes = await asset(name);
        if (foldered && name.endsWith('.js') && !name.startsWith('three-r')) {
          for (const [three, release] of bytes.toString('utf8').matchAll(/\b(three-r\d+)\/three(?:\.module|-[0-9a-f]{16})\.min\.js\b/g)) {
            for (const file of [three, release + '/LICENSE']) {
              if (there.has(file) || queued.has(file)) continue;
              queued.add(file);
              queue.push(file);
            }
          }
        }
        await writeFile(to, bytes);
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    for (const file of queued) there.add(file);
    return { files: files.length, added: queued.size };
  }

  const now = Date.now();
  const kept = [{ hash: current, at: now, files: own }];
  let replacedAt = now;
  for (const b of earlier) {
    if (kept.length > keep || now - replacedAt > keepHours * 3600e3) break;
    if (b.hash === current) continue;
    replacedAt = b.at;
    try {
      const { files, added } = await keepBuild(b);
      kept.push(b);
      console.log(`keep-builds: kept ${b.hash} (${files} files, ${added} of them its own)`);
    } catch (e) {
      if (b.hash === previous) throw new Error(`keep-builds: could not retain the live build ${previous}`, { cause: e });
      console.log(`keep-builds: could not keep ${b.hash} (${e.message})`);
    }
  }
  if (requireCurrent && (await fetcher(base + 'version.json', 'json')).build !== previous) {
    throw new Error('keep-builds: the live build changed while its assets were copied');
  }
  await writeFile(join(folder, 'builds.json'), JSON.stringify({ builds: kept }));
  if (cache) {
    // the build going live now is the one the next run retains first: its bytes are these very files
    await Promise.all(
      own.map(async name => {
        retained.add(name);
        await mkdir(dirname(join(cache, name)), { recursive: true });
        await copyFile(join(folder, name), join(cache, name));
      }),
    );
    for (const { files = [] } of kept) for (const name of files) retained.add(name); // a kept build's file that this one has too
    await prune(cache, cache, retained);
  }
  return { current, kept };
}
