/**
 * Keeps a published world in the browser, so that a second visit starts at once and works without a network: the build's files, its
 * pages, and the last builds for pages still open on them. `scripts/site.mjs` fills in its configuration and puts it into the site.
 * @module
 */

// The static-site builder fills in this configuration before minifying the worker.
const { build, base, cachePrefix, first, parts, scenes, partEngineFiles, vendor } = __SERVICE_WORKER__;
const FILES = cachePrefix + '-files',
  PAGES = cachePrefix + '-pages',
  BUILDS = base + 'kept-builds',
  VENDOR_HISTORY = base + 'kept-vendor',
  USED = base + 'used-parts',
  BUILDS_KEPT = 2,
  NETWORK_WAIT_MS = 4000,
  APP = base + 'app-' + build + '/',
  appBuild = path => path.slice(base.length).match(/^app-([0-9a-f]+)\//)?.[1],
  isVendor = path => /^(?:three-r\d+|roamwright)\//.test(path.slice(base.length)),
  partAt = new Map(Object.entries(parts).map(([part, files]) => [APP + files[0], part]));

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(install());
});

async function install() {
  const [files, pages] = await Promise.all([caches.open(FILES), caches.open(PAGES)]);
  const [used, before, builds] = await Promise.all([readList(pages, USED), adoptParts(files), readList(pages, BUILDS)]);
  // Only parts this visitor used in another build are fetched again. On the first install,
  // the browser's HTTP cache supplies the optional files that arrived before takeover.
  const wanted = new Set(first);
  for (const part of used) {
    for (const file of parts[part] ?? []) wanted.add(APP + file);
    for (const path of partEngineFiles[part] ?? []) wanted.add(path);
  }
  for (const part of [...used, ...before]) {
    for (const file of scenes[part] ?? []) wanted.add(APP + file);
  }
  const saved = await putFiles(files, wanted);
  const missing = saved.find(result => result.status === 'rejected');
  // Keep the active build's offline HTML if its replacement cannot be installed yet.
  if (missing) throw missing.reason;
  await Promise.all([noteUsed(before), keepPages(pages, builds.length > 0 && builds.at(-1) !== build)]);
}

self.addEventListener('activate', event => {
  event.waitUntil(pruneFiles().then(() => self.clients.claim()));
});

async function pruneFiles() {
  const [files, pages] = await Promise.all([caches.open(FILES), caches.open(PAGES)]);
  const [builds, vendorHistory, keys] = await Promise.all([readList(pages, BUILDS), readList(pages, VENDOR_HISTORY), files.keys()]);
  const kept = [...builds.filter(id => id !== build), build].slice(-BUILDS_KEPT);
  const previous = kept.length > 1 ? kept[0] : null;
  const pathOf = request => new URL(request.url).pathname;
  // The libraries of the build before stay with it, so that tabs still on that build can continue.
  const previousVendor = vendorHistory.find(entry => entry.build === previous)?.paths ?? [];
  const activeVendor = new Set([...previousVendor, ...vendor]);
  const history = [...(previous ? [{ build: previous, paths: previousVendor }] : []), { build, paths: vendor }];
  await Promise.all([
    pages.put(BUILDS, jsonResponse(kept)),
    pages.put(VENDOR_HISTORY, jsonResponse(history)),
    ...keys
      .filter(request => {
        const path = pathOf(request);
        if (!path.startsWith(base)) return false;
        const id = appBuild(path);
        return id ? !kept.includes(id) : isVendor(path) && !activeVendor.has(path);
      })
      .map(request => files.delete(request)),
  ]);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  const path = url.pathname;
  event.respondWith(appBuild(path) || isVendor(path) ? cacheImmutable(event, path) : networkFirst(event, path));
});

async function cacheImmutable(event, path) {
  const { request } = event;
  const files = await caches.open(FILES);
  const kept = await files.match(request);
  if (kept) return kept;
  // This can also pick up a request that finished in the HTTP cache during takeover.
  const answer = await fetch(request, { cache: 'force-cache' });
  if (answer.ok) {
    const part = partAt.get(path);
    const stored = files.put(request, answer.clone());
    const extras = part
      ? [
          noteUsed([part]),
          putFiles(
            files,
            (scenes[part] ?? []).map(file => APP + file),
          ),
        ]
      : [];
    event.waitUntil(Promise.allSettled([stored, ...extras]));
  }
  return answer;
}

function putFiles(cache, paths) {
  return Promise.allSettled(
    [...paths].map(async path => {
      if (!(await cache.match(path))) await cache.add(new Request(path, { cache: 'force-cache' }));
    }),
  );
}

async function adoptFile(files, path) {
  if (await files.match(path)) return true;
  try {
    const response = await fetch(path, { cache: 'only-if-cached', mode: 'same-origin' });
    if (!response.ok) return false;
    await files.put(path, response);
    return true;
  } catch {
    return false;
  }
}

async function adoptParts(files) {
  const found = await Promise.all(
    Object.entries(parts).map(async ([part, [entry]]) => ((await adoptFile(files, APP + entry)) ? part : null)),
  );
  const before = found.filter(Boolean);
  // Probe actual HTTP cache entries, including the engine's shared chunks. Probing a
  // dependency of a visited part does not download it if the browser never fetched it.
  const toAdopt = new Set([...vendor, ...before.flatMap(part => parts[part].map(file => APP + file))]);
  for (const path of first) toAdopt.delete(path);
  await Promise.all([...toAdopt].map(path => adoptFile(files, path)));
  return before;
}

async function keepPages(pages, refresh) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const paths = new Set([
    base,
    base + 'start.js',
    ...clients.map(client => new URL(client.url).pathname).filter(path => path.startsWith(base)),
  ]);
  if (refresh) {
    for (const request of await pages.keys()) {
      const response = await pages.match(request);
      if (response?.headers.get('content-type')?.startsWith('text/html')) paths.add(new URL(request.url).pathname);
    }
  }
  await Promise.allSettled([...paths].map(path => pages.add(path)));
}

function jsonResponse(value) {
  return new Response(JSON.stringify(value));
}
async function readList(cache, key) {
  const response = await cache.match(key);
  return response ? response.json() : [];
}

let noting = Promise.resolve();
function noteUsed(found) {
  if (found.length) {
    // Two lazy imports may finish together. Give each write the list written by the last.
    noting = noting
      .then(async () => {
        const pages = await caches.open(PAGES);
        const used = await readList(pages, USED);
        const next = [...new Set([...used, ...found])];
        if (next.length > used.length) await pages.put(USED, jsonResponse(next));
      })
      .catch(() => {});
  }
  return noting;
}

async function keptCopy(pages, request, path) {
  return (
    (await pages.match(path)) ||
    (path.endsWith('/') ? undefined : await pages.match(path + '/')) ||
    (request.mode === 'navigate' ? pages.match(base) : undefined)
  );
}

async function networkFirst(event, path) {
  const { request } = event;
  const pages = await caches.open(PAGES);
  let stored;
  const asked = fetch(request).then(answer => {
    if (answer.ok) stored = pages.put(path, answer.clone());
    return answer;
  });
  event.waitUntil(asked.then(() => stored).catch(() => {}));
  const kept = await keptCopy(pages, request, path);
  if (!kept) return asked;
  let timer;
  const late = new Promise(resolve => (timer = setTimeout(() => resolve(kept), NETWORK_WAIT_MS)));
  return Promise.race([asked.catch(() => kept), late]).finally(() => clearTimeout(timer));
}
