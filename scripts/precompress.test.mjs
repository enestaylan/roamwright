import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { precompressAssets, verifyAssetEncodings } from './precompress.mjs';

test('precompression reuses identical sources and replaces corrupt or stale cache entries', async t => {
  const root = await mkdtemp(join(tmpdir(), 'world-encodings-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const site = join(root, 'site');
  const cacheDir = join(root, 'cache');
  const first = join(site, 'current.js');
  const retained = join(site, 'retained.js');
  const options = { cacheDir };
  const includes = path => path.endsWith('.js');
  await mkdir(site);
  await writeFile(first, 'export const ready=1;');
  await writeFile(retained, 'export const ready=1;');
  await writeFile(join(site, 'version.json'), '{}');
  assert.deepEqual(await precompressAssets(site, includes, options), { files: 2, compressed: 1, reused: 0 });
  assert.equal((await readdir(site)).length, 7);
  verifyAssetEncodings(first);
  verifyAssetEncodings(retained);

  const [brotli] = await readdir(cacheDir);
  assert.deepEqual(await precompressAssets(site, includes, options), { files: 2, compressed: 0, reused: 1 });
  await writeFile(join(cacheDir, brotli), 'broken');
  assert.deepEqual(await precompressAssets(site, includes, options), { files: 2, compressed: 1, reused: 0 });
  await writeFile(first, 'export const ready=2;');
  await writeFile(retained, 'export const ready=2;');
  assert.throws(() => verifyAssetEncodings(first), /does not decode/);
  assert.deepEqual(await precompressAssets(site, includes, options), { files: 2, compressed: 1, reused: 0 });
  assert.equal((await readdir(cacheDir)).length, 2);
});
