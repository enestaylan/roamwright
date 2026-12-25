import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildThreeSubset, linkWarnings, linkWithThree, threeLink, threeNames } from './three-link.mjs';

const { resolve } = createRequire(import.meta.url);

test('a link reads Three.js from the self-hosted file by name, and tells which of its exports it uses', async () => {
  const url = '../vendor/three/three-0.min.js';
  const plugin = await threeLink(url, resolve);
  const three = plugin.resolveId('three', '/page.js');
  assert.deepEqual(plugin.resolveId(url, '/page.js'), three);
  assert.equal(plugin.resolveId('./other.js', '/page.js'), null);
  assert.deepEqual(plugin.resolveId(url, three.id), { id: url, external: true });
  assert.match(plugin.load(three.id), /^export { .*\bVector3\b.* } from "\.\.\/vendor\/three\/three-0\.min\.js";$/);
  const used = (...files) =>
    threeNames(
      files.map(three => ({ three })),
      resolve,
    );
  assert.deepEqual(await used(['Vector3', 'Color'], [], ['Box3', 'Color']), ['Box3', 'Color', 'Vector3']);
  await assert.rejects(used(['*']), /exports are reachable/);
  assert.throws(() => linkWarnings({ code: 'MISSING_EXPORT', message: 'no NoSuchThing' }), /NoSuchThing/);
});

test('a build links against the subset the last one needed, and once more only when it needs another', async t => {
  const root = mkdtempSync(join(tmpdir(), 'rw-three-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const vendor = join(root, 'vendor');
  // the world that builds has esbuild installed, not the engine
  const esbuild = { build: async ({ stdin }) => ({ outputFiles: [{ contents: Buffer.from(stdin.contents) }] }) };
  let needs = ['Vector3'];
  const build = async () => {
    const links = [];
    const { threeFile } = await linkWithThree({
      subset: names => buildThreeSubset(esbuild, names, resolve, 'es2022', vendor),
      link: async file => (links.push(file), { three: needs }),
      cacheRoot: join(root, 'cache'),
    });
    assert.deepEqual(readdirSync(vendor), [threeFile]);
    assert.equal(links.at(-1), threeFile);
    assert.equal(readFileSync(join(vendor, threeFile), 'utf8'), `export { ${needs.join(', ')} } from './three.module.js';`);
    return links.length;
  };
  assert.equal(await build(), 2, 'the first of all');
  assert.equal(await build(), 1);
  needs = ['Box3', 'Vector3'];
  assert.equal(await build(), 2);
  assert.equal(await build(), 1);
});
