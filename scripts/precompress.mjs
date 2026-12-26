// Precompress immutable assets with Brotli after the current and retained builds have been assembled. Every browser that can run a
// world's page asks for Brotli, so there is no second form.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, brotliDecompressSync, constants } from 'node:zlib';
import { walkFilesAsync } from './module-graph.mjs';

const compress = promisify(brotliCompress);
const OPTIONS = { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } };

function matchesSource(encoded, source) {
  try {
    return brotliDecompressSync(encoded, { maxOutputLength: Math.max(1, source.length) }).equals(source);
  } catch {
    return false;
  }
}

/**
 * Writes a Brotli 11 copy (`.br`) beside each of the selected site-relative paths. Identical
 * sources across retained builds share compression work. An optional cache lives
 * outside the site, is owned by this build, and keeps only its current digests. The
 * encoders run on Node's thread pool: UV_THREADPOOL_SIZE sets how many at once.
 *
 * @param {string} root Static site directory.
 * @param {(path: string) => boolean} includesAsset Selects uncompressed paths, using '/' as the separator.
 * @param {{ cacheDir?: string, concurrency?: number }} [options] Use a dedicated cache directory per site output.
 * @returns {Promise<{files: number, compressed: number, reused: number}>} Counts of files and unique sources.
 */
export async function precompressAssets(root, includesAsset, { cacheDir, concurrency = 8 } = {}) {
  const files = (await walkFilesAsync(root)).filter(file => includesAsset(relative(root, file).split(sep).join('/')));
  // Include encoder options in the key so old files cannot survive a setting change.
  const settings = JSON.stringify(OPTIONS);
  const sources = new Map();
  if (cacheDir) await mkdir(cacheDir, { recursive: true });
  let next = 0;
  let compressed = 0;

  async function writeCompressed(source, output, digest) {
    const cache = cacheDir && join(cacheDir, `${digest}.br`);
    const cached = cache && (await readFile(cache).catch(() => null));
    if (cached && matchesSource(cached, source)) return writeFile(output, cached);
    compressed++;
    await writeFile(output, await compress(source, OPTIONS));
    if (cache) await copyFile(output, cache);
  }

  async function worker() {
    while (next < files.length) {
      const file = files[next++];
      const source = await readFile(file);
      const digest = createHash('sha256').update(settings).update(source).digest('hex');
      const existing = sources.get(digest);
      if (existing) {
        await copyFile(`${await existing}.br`, `${file}.br`);
      } else {
        const ready = writeCompressed(source, `${file}.br`, digest).then(() => file);
        sources.set(digest, ready);
        await ready;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  if (cacheDir) {
    for (const name of await readdir(cacheDir)) {
      const digest = /^([a-f0-9]{64})\.br$/.exec(name)?.[1];
      if (digest && !sources.has(digest)) await rm(join(cacheDir, name));
    }
  }
  return { files: files.length, compressed, reused: sources.size - compressed };
}

/**
 * Checks that the Brotli copy exists and decodes to the exact original bytes.
 *
 * @param {string} file Path of the uncompressed asset.
 */
export function verifyAssetEncodings(file) {
  if (!matchesSource(readFileSync(`${file}.br`), readFileSync(file))) throw new Error(`${file}.br: does not decode to ${file}`);
}
