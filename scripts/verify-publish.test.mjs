import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { REVISION } from 'three';
import { pageHead } from '../runtime/pages/page-head.js';
import { precompressAssets } from './precompress.mjs';
import { sitemapText } from './sitemap.mjs';
import { verifyPublishedSite } from './verify-publish.mjs';

const ALLOWED = new RegExp(
  '^(?:' +
    'index\\.html|404\\.html|robots\\.txt|' +
    'world/(?:index\\.html|version\\.json|builds\\.json|sw\\.js|sitemap\\.xml|page-dates\\.json|manifest\\.webmanifest|icon-180\\.png)|' +
    'world/three-r\\d+/(?:three(?:\\.module|-[0-9a-f]{16})\\.min\\.js|LICENSE)|' +
    'world/roamwright/[A-Za-z0-9._+-]+/[A-Za-z0-9._-]+\\.js|' +
    'world/parts/[a-z]+-[0-9a-f]{10}\\.(?:js|css)' +
    ')$',
);

const WORLD = 'https://example.com/world/';
const HOME = `<!doctype html><html><head>${pageHead({
  title: 'World',
  description: 'A world to walk in.',
  url: WORLD,
  siteName: 'World',
  image: { url: WORLD + 'icon-180.png', width: 180, height: 180, alt: 'World' },
})}<script type="importmap">{"imports":{"~0a1b2c":"/world/parts/part-0000000002.js"}}</script></head><body><h1>World</h1></body></html>\n`;

// Lightweight parser stub checking comments and bare imports without external parser dependencies.
function stubParse(code, { onComment }) {
  for (const m of code.matchAll(/\/\/[^\n]*|\/\*([\s\S]*?)\*\//g)) {
    onComment.push({ value: m[1] ?? m[0].slice(2) });
  }
  const body = [];
  for (const m of code.matchAll(/\bfrom\s+["']([^"']+)["']/g)) {
    body.push({ source: { value: m[1] } });
  }
  return { body };
}

test('verifyPublishedSite accepts clean minified publish output and rejects leaks, comments, and bare imports', async t => {
  const root = await mkdtemp(join(tmpdir(), 'rw-verify-site-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const hash = '0123456789';
  const sub = join(root, 'world');
  const parts = join(sub, 'parts');
  const vendor = `export const REVISION="${REVISION}";`;
  const threeFile = `three-${createHash('sha256').update(vendor).digest('hex').slice(0, 16)}.min.js`;
  const three = join(sub, `three-r${REVISION}`);
  const rw = join(sub, 'roamwright/esm');
  await Promise.all([mkdir(parts, { recursive: true }), mkdir(three, { recursive: true }), mkdir(rw, { recursive: true })]);
  await Promise.all([
    writeFile(join(root, 'index.html'), '<!doctype html><html><body></body></html>\n'),
    writeFile(join(root, '404.html'), '<!doctype html><html><body></body></html>\n'),
    writeFile(join(root, 'robots.txt'), 'User-agent: *\nAllow: /\n'),
    writeFile(join(sub, 'index.html'), HOME),
    writeFile(join(sub, 'page-dates.json'), '{}'),
    writeFile(join(sub, 'version.json'), JSON.stringify({ build: hash, three: `three-r${REVISION}/${threeFile}` })),
    writeFile(join(sub, 'manifest.webmanifest'), JSON.stringify({ name: 'World' })),
    writeFile(join(sub, 'sw.js'), 'self.addEventListener("fetch",()=>{});'),
    writeFile(join(sub, 'sitemap.xml'), sitemapText([{ url: WORLD, day: '2004-05-06' }])),
    writeFile(join(sub, 'icon-180.png'), Buffer.from([137, 80, 78, 71])),
    writeFile(join(three, threeFile), vendor),
    writeFile(join(three, 'LICENSE'), 'MIT'),
    writeFile(join(rw, 'engine-abc.js'), 'export const ready=1;'),
    writeFile(join(parts, 'main-0000000001.js'), 'import{a}from"~0a1b2c";export const boot=a;'),
    writeFile(join(parts, 'part-0000000002.js'), 'export const a=1;'),
    writeFile(join(parts, 'app-0000000003.css'), 'body{margin:0}'),
  ]);

  const opts = { allowedSiteFile: ALLOWED, siteSubdir: 'world', revision: REVISION, parse: stubParse };
  assert.equal(verifyPublishedSite(root, opts).build, hash);

  await writeFile(join(sub, 'index.html'), HOME.replace(/<title>.*?<\/title>/, ''));
  assert.throws(() => verifyPublishedSite(root, opts), /index\.html: no title/, 'a page nobody could find stops the publish');
  await writeFile(join(sub, 'index.html'), HOME);

  const compressed = { ...opts, precompressed: path => path.includes('/main-') };
  assert.throws(() => verifyPublishedSite(root, compressed), /main-0000000001\.js\.br/);
  await precompressAssets(root, compressed.precompressed);
  assert.equal(verifyPublishedSite(root, compressed).build, hash);
  await writeFile(join(sub, 'version.json.br'), '');
  assert.throws(() => verifyPublishedSite(root, compressed), /non-publish file/);
  await rm(join(sub, 'version.json.br'));
  await rm(join(parts, 'main-0000000001.js.br'));

  // A build kept for the pages open on it names its own Three.js; the current one must not, nor may a file either names be missing.
  const old = 'parts/main-00000000ff.js';
  const list = async files =>
    writeFile(
      join(sub, 'builds.json'),
      JSON.stringify({
        builds: [
          { hash, at: 1, files },
          { hash: 'ab', at: 0, files: [old] },
        ],
      }),
    );
  const own = ['parts/main-0000000001.js', 'parts/part-0000000002.js', 'parts/app-0000000003.css', 'roamwright/esm/engine-abc.js'];
  await list(own);
  assert.throws(() => verifyPublishedSite(root, opts), /main-00000000ff\.js of the build ab is not there/);
  await writeFile(join(sub, old), 'import"../three-r1/three-0a0a0a0a.min.js";');
  assert.equal(verifyPublishedSite(root, opts).build, hash);
  await list([...own, old]);
  assert.throws(() => verifyPublishedSite(root, opts), /loads three-0a0a0a0a/);
  await rm(join(sub, old));
  await rm(join(sub, 'builds.json'));

  await writeFile(join(sub, 'index.html'), HOME.replace('~0a1b2c', '~ffffff'));
  assert.throws(() => verifyPublishedSite(root, opts), /asks for what is not there: parts\/main-0000000001\.js: ~0a1b2c/);
  await writeFile(join(sub, 'index.html'), HOME);

  await writeFile(join(sub, 'index.html'), '<link rel="modulepreload" href="./three-r187/three.module.min.js">');
  assert.throws(() => verifyPublishedSite(root, opts), /loads three.module.min.js/);
  await writeFile(join(sub, 'index.html'), '<!doctype html>');

  await writeFile(join(parts, 'parts.json'), '{}');
  assert.throws(() => verifyPublishedSite(root, opts), /non-publish file/);
  await rm(join(parts, 'parts.json'));

  await writeFile(join(parts, 'main-0000000001.js'), '// comment\nexport const boot=1;\n');
  assert.throws(() => verifyPublishedSite(root, opts), /unstripped JS comment/);

  await writeFile(join(parts, 'main-0000000001.js'), 'import {Scene} from "three";export const boot=Scene;');
  assert.throws(() => verifyPublishedSite(root, opts), /unbundled module import/);
});
