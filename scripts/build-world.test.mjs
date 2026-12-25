import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { layWorld } from './roamwright.mjs';

const ENGINE = fileURLToPath(new URL('../', import.meta.url)),
  COMMAND = join(ENGINE, 'scripts/roamwright.mjs');

function world(t, files = {}) {
  const home = mkdtempSync(join(tmpdir(), 'build-world-')),
    root = join(home, 'world');
  t.after(() => rmSync(home, { recursive: true, force: true }));
  layWorld(root);
  mkdirSync(join(root, 'node_modules'));
  symlinkSync(ENGINE, join(root, 'node_modules/roamwright'));
  symlinkSync(join(ENGINE, 'node_modules/three'), join(root, 'node_modules/three'));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}
const build = (root, ...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [COMMAND, 'build', ...args], { cwd: root, encoding: 'utf8' });
  return { status, said: stdout + stderr };
};

test('a new world is built whole: small, compressed, with its licences, and every address there', t => {
  const root = world(t),
    { status, said } = build(root),
    site = join(root, 'site');
  assert.equal(status, 0, said);
  assert.match(said, /^site\/index\.html: \d+ KiB before it begins/m);
  const [folder] = readdirSync(site).filter(name => name.startsWith('made-')),
    html = readFileSync(join(site, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /importmap|node_modules/);
  for (const [, name] of html.matchAll(/\b(?:src|href)="([^"#?:]+)"/g)) assert.ok(existsSync(join(site, name)), name);
  for (const name of readdirSync(join(site, folder)).filter(file => file.endsWith('.js'))) {
    const source = readFileSync(join(site, folder, name));
    assert.ok(brotliDecompressSync(readFileSync(join(site, folder, `${name}.br`))).equals(source), name);
    assert.ok(gunzipSync(readFileSync(join(site, folder, `${name}.gz`))).equals(source), name);
    assert.ok(!source.includes('/* glsl */'), `${name}: a shader as it was written`);
    for (const [, needed] of source.toString().matchAll(/new URL\("([^"]+\.js)",import\.meta\.url\)/g))
      assert.ok(existsSync(join(site, posix.join(folder, needed))), `${name} starts ${needed}`);
  }
  for (const name of ['roamwright.txt', 'three.txt']) assert.ok(existsSync(join(site, 'licenses', name)), name);
});

test('its other pages, their styles and their pictures come along, and a second build takes the place of the first', t => {
  const page = '<link rel="stylesheet" href="./index.css" /><img src="./map.svg" /><script type="module" src="./index.js"></script>',
    files = {
      'about/index.html': page,
      'about/index.css': 'p { color: red; }',
      'about/map.svg': '<svg/>',
      'about/index.js': 'console.log("about")',
    },
    root = world(t, files);
  assert.equal(build(root).status, 0);
  const html = readFileSync(join(root, 'site/about/index.html'), 'utf8');
  for (const [, name] of html.matchAll(/\b(?:src|href)="([^"#?:]+)"/g)) assert.ok(existsSync(join(root, 'site/about', name)), name);
  assert.ok(existsSync(join(root, 'site/about/map.svg')));
  rmSync(join(root, 'about'), { recursive: true });
  assert.equal(build(root).status, 0);
  assert.ok(!existsSync(join(root, 'site/about')));
});

test('it empties no folder it did not make, and says in one line what is missing', t => {
  const root = world(t, { 'site/letter.txt': 'mine' }),
    { status, said } = build(root);
  assert.equal(status, 1);
  assert.match(said, /site\/ was not made by it/);
  assert.equal(readFileSync(join(root, 'site/letter.txt'), 'utf8'), 'mine');
  assert.match(build(root, '--site', '..').said, /name a folder within the world/);
  rmSync(join(root, 'index.html'));
  assert.match(build(root, '--site', 'out').said, /there is no page here/);
});
