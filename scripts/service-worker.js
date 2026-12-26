/**
 * Keeps a published world in the browser, so that a second visit starts at once and works without a network: the build's files, its
 * pages, and the last builds for pages still open on them. `scripts/site.mjs` fills in its configuration and puts it into the site.
 * @module
 */

// The static-site builder fills in this configuration before minifying the worker (site.mjs: `shortFileList` writes the last four, and
// `partMark` is its function).
const { build, base, cachePrefix, shell, files: names, first, marks, needs } = __SERVICE_WORKER__;
const partMark = __PART_MARK__;
const FILES = cachePrefix + '-files',
  PAGES = cachePrefix + '-pages',
  BUILDS = base + 'kept-files',
  USED = base + 'used-parts',
  BUILDS_KEPT = 2,
  NETWORK_WAIT_MS = 4000,
  paths = names.split(' ').map(name => base + (name.includes('/') ? name : `parts/part-${name}.js`)),
  // A file named by its content. (`app-<build>/`: the folder of a build's own that sites had before `parts/`.)
  isLasting = path => /^(?:parts|three-r\d+|roamwright|app-[0-9a-f]+)\//.test(path.slice(base.length)),
  partAt = new Map(marks.split(' ').map((mark, index) => [paths[first + index], mark])),
  neededBy = needs.split(',').map(numbers => (numbers ? numbers.split(' ').map(number => parseInt(number, 36)) : [])),
  pathOf = request => new URL(request.url).pathname;

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(install());
});

async function install() {
  const [files, pages] = await Promise.all([caches.open(FILES), caches.open(PAGES)]);
  const [used, before, builds] = await Promise.all([readList(pages, USED), adoptParts(files), readList(pages, BUILDS)]);
  // Only parts this visitor used in another build are fetched again, and of them only the files that are new. On the first install,
  // the browser's HTTP cache supplies the optional files that arrived before takeover.
  const wanted = new Set(paths.slice(0, first));
  for (const path of filesOfParts(used)) wanted.add(path);
  const saved = await putFiles(files, wanted);
  const missing = saved.find(result => result.status === 'rejected');
  // Keep the active build's offline HTML if its replacement cannot be installed yet.
  if (missing) throw missing.reason;
  await Promise.all([noteUsed(before), keepPages(pages, builds.at(-1)?.shell !== shell)]);
}

// The files of these parts, each with all it imports. (A worker of the folders before noted a part by its whole name.)
function filesOfParts(used) {
  const opened = new Set(used.map(part => (part.includes('/') ? partMark(part) : part)));
  const reached = new Set([...paths.keys()].filter(index => opened.has(partAt.get(paths[index]))));
  for (const index of reached) for (const needed of neededBy[index - first]) reached.add(needed); // a set is walked to what joins it
  return [...reached].map(index => paths[index]);
}

self.addEventListener('activate', event => {
  event.waitUntil(pruneFiles().then(() => self.clients.claim()));
});

// A lasting file stays for as long as one of the builds kept names it: this one, and the one before for the tabs still on it.
async function pruneFiles() {
  const [files, pages] = await Promise.all([caches.open(FILES), caches.open(PAGES)]);
  const [builds, keys, pageKeys] = await Promise.all([readList(pages, BUILDS), files.keys(), pages.keys()]);
  const kept = [...builds.filter(entry => entry.build !== build), { build, shell, paths }].slice(-BUILDS_KEPT);
  const named = new Set(kept.flatMap(entry => entry.paths));
  await Promise.all([
    pages.put(BUILDS, jsonResponse(kept)),
    ...keys.filter(request => !named.has(pathOf(request))).map(request => files.delete(request)),
    // A worker from before a folder was a lasting one kept its files among the pages.
    ...pageKeys.filter(request => isLasting(pathOf(request))).map(request => pages.delete(request)),
  ]);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  const path = url.pathname;
  event.respondWith(isLasting(path) ? cacheImmutable(event, path) : networkFirst(event, path));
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
    event.waitUntil(Promise.allSettled([files.put(request, answer.clone()), part && noteUsed([part])]));
  }
  return answer;
}

function putFiles(cache, wanted) {
  return Promise.allSettled(
    [...wanted].map(async path => {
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

// Takes what the browser's own cache holds of this build, and says which parts the visitor has opened. Asking for a file so never
// fetches it.
async function adoptParts(files) {
  const held = new Set();
  await Promise.all(paths.slice(first).map(async path => (await adoptFile(files, path)) && held.add(path)));
  return [...partAt].filter(([path]) => held.has(path)).map(([, part]) => part);
}

async function keepPages(pages, refresh) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const wanted = new Set([
    base,
    base + 'start.js',
    ...clients.map(client => new URL(client.url).pathname).filter(path => path.startsWith(base)),
  ]);
  // The other pages stand still from build to build (they load start.js) for as long as the page they are all made from does.
  if (refresh) {
    for (const request of await pages.keys()) {
      const response = await pages.match(request);
      if (response?.headers.get('content-type')?.startsWith('text/html')) wanted.add(pathOf(request));
    }
  }
  await Promise.allSettled([...wanted].map(path => pages.add(path)));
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
