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
    'world/app-[0-9a-f]{10}/(?:app\\.css|files\\.json|[A-Za-z0-9.%_-]+\\.js)' +
    ')$',
);

const WORLD = 'https://example.com/world/';
const HOME = `<!doctype html><html><head>${pageHead({
  title: 'World',
  description: 'A world to walk in.',
  url: WORLD,
  siteName: 'World',
  image: { url: WORLD + 'icon-180.png', width: 180, height: 180, alt: 'World' },
})}</head><body><h1>World</h1></body></html>\n`;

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
  const app = join(sub, `app-${hash}`);
  const vendor = `export const REVISION="${REVISION}";`;
  const threeFile = `three-${createHash('sha256').update(vendor).digest('hex').slice(0, 16)}.min.js`;
  const three = join(sub, `three-r${REVISION}`);
  const rw = join(sub, 'roamwright/0.48.0');
  await Promise.all([mkdir(app, { recursive: true }), mkdir(three, { recursive: true }), mkdir(rw, { recursive: true })]);
  await Promise.all([
    writeFile(join(root, 'index.html'), '<!doctype html><html><body></body></html>\n'),
    writeFile(join(root, '404.html'), '<!doctype html><html><body></body></html>\n'),
    writeFile(join(root, 'robots.txt'), 'User-agent: *\nAllow: /\n'),
    writeFile(join(sub, 'index.html'), HOME),
    writeFile(join(sub, 'page-dates.json'), '{}'),
    writeFile(join(sub, 'version.json'), JSON.stringify({ build: hash, three: `three-r${REVISION}/${threeFile}` })),
    writeFile(join(sub, 'builds.json'), JSON.stringify({ builds: [{ hash, at: 1 }] })),
    writeFile(join(sub, 'manifest.webmanifest'), JSON.stringify({ name: 'World' })),
    writeFile(join(sub, 'sw.js'), 'self.addEventListener("fetch",()=>{});'),
    writeFile(join(sub, 'sitemap.xml'), sitemapText([{ url: WORLD, day: '2004-05-06' }])),
    writeFile(join(sub, 'icon-180.png'), Buffer.from([137, 80, 78, 71])),
    writeFile(join(three, threeFile), vendor),
    writeFile(join(three, 'LICENSE'), 'MIT'),
    writeFile(join(rw, 'engine-abc.js'), 'export const ready=1;'),
    writeFile(join(app, 'main.js'), 'export const boot=1;'),
    writeFile(join(app, 'worker.js'), 'export const work=1;'),
    writeFile(join(app, 'app.css'), 'body{margin:0}'),
    writeFile(join(app, 'files.json'), JSON.stringify(['main.js', 'worker.js', 'app.css'])),
  ]);

  const opts = { allowedSiteFile: ALLOWED, siteSubdir: 'world', revision: REVISION, parse: stubParse };
  assert.equal(verifyPublishedSite(root, opts).build, hash);

  await writeFile(join(sub, 'index.html'), HOME.replace(/<title>.*?<\/title>/, ''));
  assert.throws(() => verifyPublishedSite(root, opts), /index\.html: no title/, 'a page nobody could find stops the publish');
  await writeFile(join(sub, 'index.html'), HOME);

  const compressed = { ...opts, precompressed: path => path.endsWith('/main.js') };
  assert.throws(() => verifyPublishedSite(root, compressed), /main\.js\.br/);
  await precompressAssets(root, compressed.precompressed);
  assert.equal(verifyPublishedSite(root, compressed).build, hash);
  await writeFile(join(sub, 'version.json.br'), '');
  assert.throws(() => verifyPublishedSite(root, compressed), /non-publish file/);
  await rm(join(sub, 'version.json.br'));
  await rm(join(app, 'main.js.br'));
  await rm(join(app, 'main.js.gz'));

  await writeFile(join(sub, 'index.html'), '<link rel="modulepreload" href="./three-r187/three.module.min.js">');
  assert.throws(() => verifyPublishedSite(root, opts), /loads three.module.min.js/);
  await writeFile(join(sub, 'index.html'), '<!doctype html>');

  await writeFile(join(app, 'parts.json'), '{}');
  assert.throws(() => verifyPublishedSite(root, opts), /non-publish file/);
  await rm(join(app, 'parts.json'));

  await writeFile(join(app, 'main.js'), '// comment\nexport const boot=1;\n');
  assert.throws(() => verifyPublishedSite(root, opts), /unstripped JS comment/);

  await writeFile(join(app, 'main.js'), 'import {Scene} from "three";export const boot=Scene;');
  assert.throws(() => verifyPublishedSite(root, opts), /unbundled module import/);
});
