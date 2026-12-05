import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8');
const origin = 'https://example.test';
const base = '/world/';
const appPath = build => base + 'app-' + build + '/';
const vendorPath = build => base + 'roamwright/' + build + '/';
const pathname = input => new URL(input.url ?? input, origin).pathname;

function createSite() {
  const stores = new Map();
  const httpCache = new Map();
  const wire = [];
  const missing = new Set();
  let online = true;
  let live;
  const request = (input, options = {}) => new Request(new URL(input.url ?? input, origin), options);
  const fetch = async (input, options = {}) => {
    const path = pathname(input);
    const cache = options.cache ?? input.cache;
    if (cache === 'only-if-cached') assert.equal(options.mode, 'same-origin');
    if (cache === 'only-if-cached' || cache === 'force-cache') {
      if (httpCache.has(path)) return httpCache.get(path).clone();
      if (cache === 'only-if-cached') return new Response(null, { status: 504 });
    }
    if (!online) throw new Error('offline');
    wire.push(path);
    const response = missing.has(path) ? new Response(null, { status: 503 }) : live(path);
    if (response.ok && (path.includes('/app-') || path.includes('/roamwright/'))) httpCache.set(path, response.clone());
    return response;
  };
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const data = stores.get(name);
      return {
        match: async input => data.get(pathname(input))?.clone(),
        put: async (input, response) => data.set(pathname(input), response.clone()),
        delete: async input => data.delete(pathname(input)),
        keys: async () => [...data.keys()].map(path => request(path)),
        add: async input => {
          const response = await fetch(input);
          if (!response.ok) throw new Error('missing ' + pathname(input));
          data.set(pathname(input), response.clone());
        },
      };
    },
  };
  function deploy(build) {
    const app = appPath(build);
    const engine = vendorPath(build);
    const config = {
      build,
      base,
      cachePrefix: 'test',
      partAliases: { 'old-land': 'land' },
      first: [app + 'main.js', engine + 'startup.js'],
      parts: { land: ['land.js', 'land-shared.js'], played: ['played.js'], untouched: ['untouched.js'] },
      scenes: { land: ['scene-catalog.js'] },
      partEngineFiles: {
        land: [engine + 'land.js', engine + 'shared.js'],
        played: [engine + 'played.js', engine + 'shared.js'],
        untouched: [engine + 'untouched.js'],
      },
      vendor: ['startup.js', 'shared.js', 'land.js', 'played.js', 'untouched.js'].map(file => engine + file),
    };
    live = path =>
      path === base || path === base + 'location/harbour/'
        ? new Response(build + ':' + path, { headers: { 'content-type': 'text/html; charset=utf-8' } })
        : path.startsWith(app) || path.startsWith(engine)
          ? new Response(path)
          : new Response(null, { status: 404 });
    const events = new Map();
    runInNewContext(template.replace('__SERVICE_WORKER__', JSON.stringify(config)), {
      caches,
      fetch,
      URL,
      Response,
      Request: function (input, options) {
        return request(input, options);
      },
      setTimeout,
      clearTimeout,
      self: {
        location: new URL(origin + base),
        clients: { claim() {}, matchAll: async () => [{ url: origin + base }] },
        skipWaiting() {},
        addEventListener: (type, listener) => events.set(type, listener),
      },
    });
    const dispatch = async (type, input) => {
      const pending = [];
      let response;
      const event = { request: input, waitUntil: promise => pending.push(promise), respondWith: promise => (response = promise) };
      events.get(type)(event);
      const answer = await response;
      await Promise.all(pending);
      return answer;
    };
    return {
      activate: async () => {
        await dispatch('install');
        await dispatch('activate');
      },
      load: (path, options) => dispatch('fetch', { url: origin + path, method: 'GET', ...options }),
    };
  }
  return { deploy, wire, httpCache, stores, fetch, missing, goOffline: () => (online = false) };
}

test('first install reads optional chunks from the HTTP cache without downloading them', async () => {
  const site = createSite();
  const worker = site.deploy('aaaa');
  const app = appPath('aaaa');
  const engine = vendorPath('aaaa');
  for (const file of [app + 'land.js', app + 'land-shared.js', engine + 'land.js', engine + 'shared.js']) await site.fetch(file);
  site.wire.length = 0;
  await worker.activate();

  const files = site.stores.get('test-files');
  assert.ok(files.has(engine + 'land.js'));
  assert.ok(files.has(engine + 'shared.js'));
  assert.ok(files.has(app + 'scene-catalog.js'));
  assert.ok(files.has(app + 'land-shared.js'));
  assert.ok(!files.has(engine + 'played.js'));
  assert.ok(!files.has(app + 'untouched.js'));
  assert.ok(site.wire.every(path => !path.includes('land') && !path.includes('untouched') && !path.includes('played')));

  // This file finished during takeover and missed the install probe.
  await site.fetch(engine + 'played.js');
  site.goOffline();
  assert.ok((await worker.load(engine + 'played.js')).ok);
  assert.ok(files.has(engine + 'played.js'));
  site.httpCache.clear();
  assert.ok((await worker.load(engine + 'played.js')).ok);
  assert.ok((await worker.load(app + 'land.js')).ok);
  assert.ok((await worker.load(base, { mode: 'navigate' })).ok);
});

test('updates restore visited parts and pages and remove the third-oldest vendor and app files', async () => {
  const site = createSite();
  const a = site.deploy('aaaa');
  await a.activate();
  await a.load(base + 'location/harbour/', { mode: 'navigate' });
  await Promise.all([a.load(appPath('aaaa') + 'land.js'), a.load(appPath('aaaa') + 'played.js'), a.load(vendorPath('aaaa') + 'played.js')]);
  const pages = site.stores.get('test-pages');
  // The old deployment recorded the land under its earlier module name.
  pages.set(base + 'used-parts', new Response(JSON.stringify(['old-land', 'played'])));

  for (const build of ['bbbb', 'cccc']) {
    const worker = site.deploy(build);
    site.wire.length = 0;
    await worker.activate();
    const files = site.stores.get('test-files');
    assert.ok(files.has(appPath(build) + 'land-shared.js'));
    assert.ok(files.has(appPath(build) + 'scene-catalog.js'));
    assert.ok(files.has(appPath(build) + 'played.js'));
    assert.ok(files.has(vendorPath(build) + 'shared.js'));
    assert.ok(files.has(vendorPath(build) + 'played.js'));
    assert.ok(!site.wire.some(path => path.includes('untouched')));
    assert.equal(
      await pages
        .get(base + 'location/harbour/')
        .clone()
        .text(),
      build + ':' + base + 'location/harbour/',
    );
    if (build === 'cccc') {
      assert.ok(![...files.keys()].some(path => path.includes('aaaa')));
      assert.ok(files.has(appPath('bbbb') + 'main.js'));
      assert.ok(files.has(vendorPath('bbbb') + 'played.js'));
      site.goOffline();
      site.httpCache.clear();
      const count = site.wire.length;
      assert.ok((await worker.load(appPath(build) + 'played.js')).ok);
      assert.ok((await worker.load(vendorPath(build) + 'played.js')).ok);
      assert.equal(
        await (await worker.load(base + 'location/harbour/', { mode: 'navigate' })).text(),
        build + ':' + base + 'location/harbour/',
      );
      assert.equal(site.wire.length, count);
    }
  }
});

test('an incomplete update leaves the offline page on its previous build and can be retried', async () => {
  const site = createSite();
  const first = site.deploy('aaaa');
  await first.activate();
  await first.load(appPath('aaaa') + 'played.js');
  const next = site.deploy('bbbb');
  const required = vendorPath('bbbb') + 'played.js';
  const pages = site.stores.get('test-pages');
  site.missing.add(required);
  await assert.rejects(next.activate(), /missing/);
  assert.equal(await pages.get(base).clone().text(), 'aaaa:' + base);
  assert.deepEqual(
    await pages
      .get(base + 'kept-builds')
      .clone()
      .json(),
    ['aaaa'],
  );
  site.missing.delete(required);
  await next.activate();
  assert.equal(await pages.get(base).clone().text(), 'bbbb:' + base);
});
