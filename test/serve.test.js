// The local server (scripts/serve.py): gzip, the page's address fallback, a subfolder's own page, and the simulator's entry.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync } from 'node:zlib';

const serveScript = fileURLToPath(new URL('../scripts/serve.py', import.meta.url));
const site = mkdtempSync(join(tmpdir(), 'roamwright-serve-'));
const PAGE = '<!doctype html><script type="module" src="./app/main.js"></script><script src="./app/part-ab12.js"></script>';
writeFileSync(join(site, 'index.html'), PAGE);
mkdirSync(join(site, 'app'));
writeFileSync(join(site, 'app', 'main.js'), 'export const answer = 42;\n'.repeat(40));
mkdirSync(join(site, 'second', 'deep'), { recursive: true });
writeFileSync(join(site, 'second', 'index.html'), '<!doctype html>second');

const servers = [];
async function serve(env = {}) {
  const child = spawn('python3', ['-u', serveScript, '0'], {
    cwd: site,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  servers.push(child);
  const [line] = await once(createInterface({ input: child.stdout }), 'line');
  return 'http://127.0.0.1:' + line.match(/ port (\d+)/)[1];
}
const get = (url, headers = {}) => fetch(url, { headers, redirect: 'manual' });

let base;
before(async () => {
  base = await serve({ SERVE_ENTRY: '', SERVE_ROUTE_PARAM: 'r' });
});
after(() => {
  for (const child of servers) child.kill();
  rmSync(site, { recursive: true, force: true });
});

test('files are gzipped when asked and checked afresh on every load', async () => {
  const res = await get(base + '/app/main.js', { 'Accept-Encoding': 'gzip' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-encoding'), 'gzip');
  assert.equal(res.headers.get('cache-control'), 'no-cache');
  const raw = await fetch(base + '/app/main.js', { headers: { 'Accept-Encoding': 'identity' } });
  assert.equal(raw.headers.get('content-encoding'), null);
  assert.match(await raw.text(), /answer = 42/);
});

test('an address that is no file goes back to the page as ?r=, to the nearest folder with a page', async () => {
  let res = await get(base + '/location/harbour');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/?r=location/harbour');
  assert.equal((await get(base + '/location/harbour?quality=low')).headers.get('location'), '/?r=location/harbour&quality=low');
  res = await get(base + '/second/deep/market/');
  assert.equal(res.headers.get('location'), '/second/?r=deep/market');
  res = await get(base + '/missing.js');
  assert.equal(res.status, 404, 'a missing file (with a dot) is a plain 404');
});

test('a site made to be published is served as its host does: the Brotli copies as they are, kept for good', async () => {
  const code = 'export const five = 5;\n'.repeat(30);
  mkdirSync(join(site, '.made', 'app-1'), { recursive: true });
  writeFileSync(join(site, '.made', 'index.html'), '<!doctype html>published');
  writeFileSync(join(site, '.made', 'app-1', 'main.js'), code);
  writeFileSync(join(site, '.made', 'app-1', 'main.js.br'), brotliCompressSync(code));
  const made = await serve({ SERVE_ALIAS: '/world/=.made' });
  assert.match(await (await get(made + '/index.html')).text(), /app\/main\.js/, 'the folder keeps its own page');
  assert.equal((await get(made + '/world/')).headers.get('cache-control'), 'no-cache');
  let res = await get(made + '/world/app-1/main.js', { 'Accept-Encoding': 'gzip, br' });
  assert.equal(res.headers.get('content-encoding'), 'br');
  assert.equal(Number(res.headers.get('content-length')), brotliCompressSync(code).length);
  assert.match(res.headers.get('cache-control'), /immutable/);
  assert.match(res.headers.get('content-type'), /javascript/);
  assert.equal(await res.text(), code);
  res = await get(made + '/world/app-1/main.js', { 'Accept-Encoding': 'gzip' });
  assert.equal(res.headers.get('content-encoding'), 'gzip', 'a browser that asks for no Brotli gets none');
  assert.equal(await res.text(), code);
  mkdirSync(join(site, '.before'));
  writeFileSync(join(site, '.before', 'index.html'), '<!doctype html>before');
  writeFileSync(join(site, '.before', 'old.js'), 'old');
  const two = await serve({ SERVE_ALIAS: '/world/=.made|.before' });
  assert.match(await (await get(two + '/world/')).text(), /published/);
  assert.equal(await (await get(two + '/world/old.js')).text(), 'old', 'a page of the build before still gets its parts');
});

test('with a certificate, one port answers http and https', async () => {
  const at = name => join(site, name);
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '2',
      '-subj',
      '/CN=localhost',
      '-keyout',
      at('own.key'),
      '-out',
      at('own.crt'),
    ],
    { stdio: 'ignore' },
  );
  const both = await serve({ SERVE_CERTIFICATE: at('own.crt') });
  assert.equal((await get(both + '/app/main.js')).status, 200);
  const asked = request(both.replace('http:', 'https:') + '/app/main.js', { rejectUnauthorized: false, agent: false }).end();
  const [answer] = await once(asked, 'response');
  assert.equal(answer.statusCode, 200);
  assert.match(Buffer.concat(await answer.toArray()).toString(), /answer = 42/);
});

test('a certificate that is not there is named, and nothing is served', async () => {
  const run = spawn('python3', [serveScript, '0'], {
      env: { ...process.env, SERVE_CERTIFICATE: 'gone/site.crt' },
      stdio: ['ignore', 'ignore', 'pipe'],
    }),
    [said, [code]] = await Promise.all([run.stderr.toArray(), once(run, 'exit')]);
  assert.equal(code, 1);
  assert.match(Buffer.concat(said).toString(), /SERVE_CERTIFICATE needs gone\/site\.crt/);
});

test('the fallback can be turned off', async () => {
  const plain = await serve({ SERVE_ROUTE_PARAM: '' });
  assert.equal((await get(plain + '/location/harbour')).status, 404);
});

test("the simulator's entry: the page is always the entry's, unstamped scripts stamped, nothing kept", async () => {
  const sim = await serve({ SERVE_ENTRY: 'r=location/harbour&mute' });
  const res = await get(sim + '/');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/?r=location/harbour&mute');
  const page = await get(sim + '/?r=location/harbour&mute', { 'Accept-Encoding': 'gzip' });
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.equal(page.headers.get('content-encoding'), 'gzip');
  const html = await page.text(); // fetch takes the gzip off itself
  assert.match(html, /"\.\/app\/main\.js\?v=\d+"/);
  assert.match(html, /"\.\/app\/part-ab12\.js"/, 'a script named by its contents is left alone');
});

test('a simulator measurement is injected before the world and returned by POST', async () => {
  const init = join(site, 'init.js');
  const report = join(site, 'out', 'census.json');
  writeFileSync(init, 'window.beforeWorld = 42;');
  const measured = await serve({ SERVE_ENTRY: 'r=location/harbour&mute', SERVE_INIT: init, SERVE_REPORT: report });
  for (const encoding of ['gzip', 'identity']) {
    const page = await get(measured + '/?r=location/harbour&mute', { 'Accept-Encoding': encoding });
    const html = await page.text();
    assert.ok(html.indexOf('window.beforeWorld = 42;') < html.indexOf('type="module"'), `${encoding}: the observer runs first`);
  }
  const response = await fetch(measured + '/__roamwright-report', { method: 'POST', body: '{"programs":[]}' });
  assert.equal(response.status, 204);
  assert.equal(readFileSync(report, 'utf8'), '{"programs":[]}');
});

test('an alias serves a prefix from another folder, the bare prefix sent on to its folder', async () => {
  mkdirSync(join(site, '.tools', 'board'), { recursive: true });
  writeFileSync(join(site, '.tools', 'board', 'index.html'), '<!doctype html>board');
  writeFileSync(join(site, '.tools', 'state.yaml'), 'lanes: {}\n');
  const aliased = await serve({ SERVE_ALIAS: '/board/=.tools/board, /board/data/=.tools' });
  let res = await get(aliased + '/board');
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), '/board/');
  res = await get(aliased + '/board/');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /board/);
  res = await get(aliased + '/board/data/state.yaml');
  assert.equal(res.status, 200, 'the longer prefix wins');
  assert.equal(await res.text(), 'lanes: {}\n');
  assert.equal((await get(aliased + '/location/harbour')).headers.get('location'), '/?r=location/harbour', 'other addresses as before');
});

test('the server can listen on every address, still answering on this machine', async () => {
  const open = await serve({ SERVE_HOST: '0.0.0.0' });
  const res = await get(open + '/app/main.js');
  assert.equal(res.status, 200);
});
