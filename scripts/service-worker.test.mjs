import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { partMark } from './site.mjs';

const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8');
const origin = 'https://example.test';
const base = '/world/';
const partPath = (name, build) => `${base}parts/part-${name}${build}.js`; // a part whose content each build changes
const LASTS = base + 'parts/part-1a57.js'; // one that no build changes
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
    if (response.ok && (path.includes('/parts/') || path.includes('/roamwright/'))) httpCache.set(path, response.clone());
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
  function deploy(build, { shell = 'shell' } = {}) {
    const engine = vendorPath(build);
    const config = {
      build,
      base,
      cachePrefix: 'test',
      shell,
      files: [`f1${build}`, `roamwright/${build}/startup.js`, `1a${build}`, `5e${build}`, `b1${build}`, `0e${build}`, '1a57']
        .concat(['land', 'shared', 'played'].map(name => `roamwright/${build}/${name}.js`))
        .join(' '),
      first: 2,
      // the land, a part it shares, the played one and the one nobody opens; the land needs `shared` by way of its own part
      ...{
        marks: ['src/land.js', 'src/shared.js', 'src/played.js', 'src/untouched.js'].map(partMark).join(' '),
        needs: '3 6 7,8,8 9,,,,,',
      },
    };
    live = path =>
      path === base || path === base + 'start.js' || path === base + 'location/harbour/'
        ? new Response(build + ':' + path, { headers: { 'content-type': 'text/html; charset=utf-8' } })
        : path === LASTS || (path.startsWith(base + 'parts/') && path.includes(build)) || path.startsWith(engine)
          ? new Response(path)
          : new Response(null, { status: 404 });
    const events = new Map();
    runInNewContext(template.replace('__PART_MARK__', String(partMark)).replace('__SERVICE_WORKER__', JSON.stringify(config)), {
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

const LAND = build => partPath('1a', build),
  SHARED = build => partPath('5e', build),
  PLAYED = build => partPath('b1', build),
  UNTOUCHED = build => partPath('0e', build);

test('first install reads optional chunks from the HTTP cache without downloading them', async () => {
  const site = createSite();
  const worker = site.deploy('aaaa');
  const engine = vendorPath('aaaa');
  for (const file of [LAND('aaaa'), SHARED('aaaa'), LASTS, engine + 'land.js', engine + 'shared.js']) await site.fetch(file);
  site.wire.length = 0;
  await worker.activate();

  const files = site.stores.get('test-files');
  for (const file of [LAND('aaaa'), SHARED('aaaa'), LASTS, engine + 'land.js', engine + 'shared.js']) assert.ok(files.has(file), file);
  assert.ok(!files.has(engine + 'played.js') && !files.has(UNTOUCHED('aaaa')));
  assert.deepEqual(
    site.wire.sort(),
    [base, base + 'start.js', partPath('f1', 'aaaa'), engine + 'startup.js'].sort(),
    'only what every visitor needs is asked of the network: nothing of a land ahead of its visit',
  );

  // This file finished during takeover and missed the install probe.
  await site.fetch(engine + 'played.js');
  site.goOffline();
  assert.ok((await worker.load(engine + 'played.js')).ok);
  assert.ok(files.has(engine + 'played.js'));
  site.httpCache.clear();
  assert.ok((await worker.load(engine + 'played.js')).ok);
  assert.ok((await worker.load(LAND('aaaa'))).ok);
  assert.ok((await worker.load(base, { mode: 'navigate' })).ok);
});

test('an update fetches what changed of the visited parts, once, and leaves out the build before the last', async () => {
  const site = createSite();
  const a = site.deploy('aaaa');
  await a.activate();
  await a.load(base + 'location/harbour/', { mode: 'navigate' });
  await Promise.all([LAND('aaaa'), PLAYED('aaaa'), LASTS, vendorPath('aaaa') + 'played.js'].map(path => a.load(path)));
  const pages = site.stores.get('test-pages');
  const visited = () =>
    pages
      .get(base + 'location/harbour/')
      .clone()
      .text();

  for (const build of ['bbbb', 'cccc']) {
    const shell = build === 'cccc' ? 'another' : 'shell';
    const worker = site.deploy(build, { shell });
    site.wire.length = 0;
    await worker.activate();
    const files = site.stores.get('test-files');
    for (const file of [LAND(build), SHARED(build), PLAYED(build), vendorPath(build) + 'shared.js', vendorPath(build) + 'played.js'])
      assert.ok(files.has(file), file);
    assert.ok(!site.wire.includes(UNTOUCHED(build)));
    assert.ok(files.has(LASTS) && !site.wire.includes(LASTS), 'a part that did not change is not asked for again');
    assert.equal(new Set(site.wire).size, site.wire.length, 'nothing is asked for twice');
    // pages stand still from build to build: they come again only when the page they are all made from has changed
    assert.equal(await visited(), (shell === 'shell' ? 'aaaa' : build) + ':' + base + 'location/harbour/');
  }
  const files = site.stores.get('test-files');
  assert.ok(![...files.keys()].some(path => path.includes('aaaa')));
  assert.ok(files.has(partPath('f1', 'bbbb')) && files.has(vendorPath('bbbb') + 'played.js'), 'the build before stays for the tabs on it');
  const worker = site.deploy('cccc', { shell: 'another' });
  site.goOffline();
  site.httpCache.clear();
  const count = site.wire.length;
  for (const file of [PLAYED('cccc'), LASTS, vendorPath('cccc') + 'played.js']) assert.ok((await worker.load(file)).ok);
  assert.equal(await (await worker.load(base + 'location/harbour/', { mode: 'navigate' })).text(), 'cccc:' + base + 'location/harbour/');
  assert.equal(site.wire.length, count);
});

test('what a worker of the folders before kept is cleared away', async () => {
  const site = createSite();
  const worker = site.deploy('aaaa');
  site.stores.set('test-files', new Map([[base + 'app-0000/main.js', new Response('old')]]));
  site.stores.set('test-pages', new Map([[partPath('f1', 'aaaa'), new Response('kept as a page')]]));
  await worker.activate();
  assert.deepEqual([...site.stores.get('test-files').keys()].sort(), [partPath('f1', 'aaaa'), vendorPath('aaaa') + 'startup.js'].sort());
  assert.ok(!site.stores.get('test-pages').has(partPath('f1', 'aaaa')));
});

test('a part noted by its whole name, as before, is fetched again under its mark', async () => {
  const site = createSite();
  const worker = site.deploy('aaaa');
  site.stores.set('test-pages', new Map([[base + 'used-parts', new Response('["src/land.js","src/gone.js"]')]]));
  await worker.activate();
  const files = [...site.stores.get('test-files').keys()];
  assert.ok([LAND('aaaa'), SHARED('aaaa'), LASTS, vendorPath('aaaa') + 'shared.js'].every(file => files.includes(file)));
  assert.ok(!files.includes(PLAYED('aaaa')) && !files.includes(UNTOUCHED('aaaa')));
});

test('an incomplete update leaves the offline page on its previous build and can be retried', async () => {
  const site = createSite();
  const first = site.deploy('aaaa');
  await first.activate();
  await first.load(PLAYED('aaaa'));
  const next = site.deploy('bbbb');
  const required = vendorPath('bbbb') + 'played.js';
  const pages = site.stores.get('test-pages');
  const keptBuilds = async () =>
    (
      await pages
        .get(base + 'kept-files')
        .clone()
        .json()
    ).map(({ build }) => build);
  site.missing.add(required);
  await assert.rejects(next.activate(), /missing/);
  assert.equal(await pages.get(base).clone().text(), 'aaaa:' + base);
  assert.deepEqual(await keptBuilds(), ['aaaa']);
  site.missing.delete(required);
  await next.activate();
  assert.equal(await pages.get(base).clone().text(), 'bbbb:' + base);
  assert.deepEqual(await keptBuilds(), ['aaaa', 'bbbb']);
});
