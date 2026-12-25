// Precompress immutable assets after the current and retained builds have been assembled.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, brotliDecompressSync, constants, gunzipSync, gzip } from 'node:zlib';
import { walkFilesAsync } from './module-graph.mjs';

const encodings = [
  {
    suffix: '.br',
    compress: promisify(brotliCompress),
    options: { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } },
    decompress: brotliDecompressSync,
  },
  { suffix: '.gz', compress: promisify(gzip), options: { level: 9 }, decompress: gunzipSync },
];

function matchesSource(encoded, source, encoding) {
  try {
    return encoding.decompress(encoded, { maxOutputLength: Math.max(1, source.length) }).equals(source);
  } catch {
    return false;
  }
}

/**
 * Writes Brotli 11 and gzip 9 sidecars for selected site-relative paths. Identical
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
  const settings = JSON.stringify(encodings.map(({ options }) => options));
  const sources = new Map();
  if (cacheDir) await mkdir(cacheDir, { recursive: true });
  let next = 0;
  let compressed = 0;

  async function writeEncodings(source, output, digest) {
    const cache = cacheDir && join(cacheDir, digest);
    const cached = cache && (await Promise.all(encodings.map(({ suffix }) => readFile(cache + suffix).catch(() => null))));
    if (cached && encodings.every((encoding, index) => cached[index] && matchesSource(cached[index], source, encoding))) {
      await Promise.all(encodings.map(({ suffix }, index) => writeFile(output + suffix, cached[index])));
      return;
    }
    compressed++;
    await Promise.all(
      encodings.map(async ({ suffix, compress, options }) => {
        const bytes = await compress(source, options);
        await writeFile(output + suffix, bytes);
        if (cache) await copyFile(output + suffix, cache + suffix);
      }),
    );
  }

  async function worker() {
    while (next < files.length) {
      const file = files[next++];
      const source = await readFile(file);
      const digest = createHash('sha256').update(settings).update(source).digest('hex');
      const existing = sources.get(digest);
      if (existing) {
        const original = await existing;
        await Promise.all(encodings.map(({ suffix }) => copyFile(original + suffix, file + suffix)));
      } else {
        const ready = writeEncodings(source, file, digest).then(() => file);
        sources.set(digest, ready);
        await ready;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker));
  if (cacheDir) {
    for (const name of await readdir(cacheDir)) {
      const digest = /^([a-f0-9]{64})\.(?:br|gz)$/.exec(name)?.[1];
      if (digest && !sources.has(digest)) await rm(join(cacheDir, name));
    }
  }
  return { files: files.length, compressed, reused: sources.size - compressed };
}

/**
 * Checks that both sidecars exist and decode to the exact original bytes.
 *
 * @param {string} file Path of the uncompressed asset.
 */
export function verifyAssetEncodings(file) {
  const source = readFileSync(file);
  for (const encoding of encodings) {
    const sidecar = file + encoding.suffix;
    if (!matchesSource(readFileSync(sidecar), source, encoding)) throw new Error(`${sidecar}: does not decode to ${file}`);
  }
}
