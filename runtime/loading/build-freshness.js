/**
 * Published build freshness watcher: reads the build's id from the page, registers the service worker once settled, polls `version.json`, and renews open tabs
 * without interrupting active exploration (renews immediately on the title screen, or on return
 * from a long background stay; notifies once otherwise). An open page of an old build whose parts have left the site is
 * offered the renewal at once. Worker-safe: host enters via parameters.
 *
 * ```js
 * console.log(extractBuildId('https://haven.example/app-1a2b3c4d5e/main.js')); // '1a2b3c4d5e'
 * console.log(extractBuildId('http://localhost:8000/src/main.js')); // null: a page under work is not watched
 * ```
 *
 * @level page
 * @need an open page that takes up a new build without disturbing the visitor
 * @module
 */

/**
 * The build a published page is of, as the site builder wrote it into the page (scripts/site.mjs); null of a local build. A script cannot
 * tell by its own address: its file may belong to many builds.
 *
 * @param {object} [host=globalThis]
 * @returns {string | null}
 */
export const publishedBuild = (host = globalThis) => host.worldBuild ?? null;

/**
 * Extracts a hexadecimal build id from a versioned script URL (`.../app-<hash>/...`).
 * Returns null for local unversioned development builds.
 *
 * @param {string} scriptUrl Running module URL (`import.meta.url`).
 * @param {RegExp} [pattern=/\/app-([0-9a-f]+)\//]
 * @returns {string | null}
 */
export function extractBuildId(scriptUrl, pattern = /\/app-([0-9a-f]+)\//) {
  try {
    return new URL(scriptUrl).pathname.match(pattern)?.[1] ?? null;
  } catch {
    return null;
  }
}

const BUILD_IN_ADDRESS = 'b'; // the build a title reloaded for, left in its address: the renewal note when storage is denied

/**
 * Starts polling for newer published builds and registering the site's service worker on a published page. Does nothing on a local build
 * (neither `publishedBuild` nor `extractBuildId` knows one).
 *
 * @param {object} options
 * @param {string} [options.scriptUrl=''] Running script URL (`import.meta.url`), for a site that keeps each build in a folder of its own.
 * @param {string} options.versionUrl URL of `version.json`.
 * @param {string} [options.serviceWorkerUrl] URL of `sw.js` to register after `workerAfterMs`.
 * @param {string} [options.storageKey='roamwright:renewed'] Session storage key guarding against repeat renewal. Where storage is
 *   denied, the `b` a title reload left in the address guards instead.
 * @param {() => boolean} options.isInWorld Returns true once the visitor has left the title screen.
 * @param {() => boolean} options.canRenewInWorld Returns true when renewing in-world is safe (play mode, no panel).
 * @param {() => void} options.onRenewInWorld Renews the active world page where the visitor stands.
 * @param {(message: string, seconds: number) => void} [options.onNotify] Shows a toast message.
 * @param {() => void} [options.onPartGone] Offers the visitor the renewal: a part the page asked for is gone with its build
 *   (`partGone`), and no second try brings it.
 * @param {number} [options.askEveryMs=180000] Polling interval in milliseconds.
 * @param {number} [options.awayMs=600000] Background duration in milliseconds after which returning allows in-world renewal.
 * @param {number} [options.workerAfterMs=4000] Delay before registering the service worker.
 * @param {number} [options.warningMs=1500] Delay between toast warning and in-world renewal.
 * @param {number} [options.toldSeconds=7] Duration of the manual-reload notification.
 * @param {object} [options.host=globalThis]
 * @returns {{ build: string | null, ask: (returned?: boolean) => Promise<void>, partGone: () => Promise<void>, dispose: () => void }}
 *   `partGone` is to be called when a part of the page could not be fetched.
 */
export function watchBuildFreshness({
  scriptUrl = '',
  versionUrl,
  serviceWorkerUrl,
  storageKey = 'roamwright:renewed',
  isInWorld,
  canRenewInWorld,
  onRenewInWorld,
  onNotify = () => {},
  onPartGone = () => {},
  askEveryMs = 180000,
  awayMs = 600000,
  workerAfterMs = 4000,
  warningMs = 1500,
  toldSeconds = 7,
  host = globalThis,
}) {
  const build = publishedBuild(host) ?? extractBuildId(scriptUrl);
  const doc = host.document;
  const loc = host.location;
  let storage = null;
  try {
    storage = host.sessionStorage;
  } catch {
    // Some privacy settings deny even reading the storage property; freshness checks still work without a renewal note.
  }
  const nav = host.navigator;
  let newer = null;
  let hiddenAt = 0;
  let told = false;
  let pollTimer = 0;
  let swTimer = 0;

  function renew(returned) {
    if (!newer || doc?.hidden) return;
    const inWorld = isInWorld();
    if (inWorld && !(returned && canRenewInWorld())) {
      if (!told) onNotify('A newer build of the world is out: reload the page to see it.', toldSeconds);
      told = true;
      return;
    }
    try {
      storage?.setItem(storageKey, newer);
    } catch {
      // A renewal note is optional; never let it prevent the renewal itself.
    }
    if (!inWorld) {
      const title = new URL(loc.href);
      title.searchParams.set(BUILD_IN_ADDRESS, newer);
      loc.replace(title);
      return;
    }
    onNotify('A newer build of the world is out: loading it.', 3);
    host.setTimeout(onRenewInWorld, warningMs);
  }

  // The build this tab already reloaded for. The note in its storage is read first; where storage is denied, the title's own
  // reload left the build in the address, which stands in for it. Without one of the two, a build that is announced and never
  // served would reload the page on every check.
  function renewedFor() {
    try {
      const noted = storage?.getItem(storageKey);
      if (noted) return noted;
    } catch {
      // Storage denied: the address is looked at instead.
    }
    try {
      return new URL(loc.href).searchParams.get(BUILD_IN_ADDRESS);
    } catch {
      return null;
    }
  }

  async function published() {
    const response = await host.fetch(versionUrl, { cache: 'no-store' });
    return (await response.json()).build;
  }

  async function partGone() {
    if (!build) return;
    try {
      const current = newer || (await published());
      if (!current || current === build) return; // the network's fault, or the site's: a second try may bring it
      newer = current;
    } catch {
      return; // offline: whoever asked for the part says so
    }
    if (isInWorld() || renewedFor() === newer) onPartGone();
    else renew(false);
  }

  async function ask(returned = false) {
    if (!build || newer) return;
    try {
      const current = await published();
      if (!current || current === build || renewedFor() === current) return;
      newer = current;
      renew(returned);
    } catch {
      // Offline or missing version manifest: try again later.
    }
  }

  function onVisibility() {
    if (doc.hidden) {
      hiddenAt = Date.now();
      return;
    }
    const returned = hiddenAt > 0 && Date.now() - hiddenAt >= awayMs;
    hiddenAt = 0;
    if (newer) renew(returned);
    else ask(returned);
  }

  if (build) {
    if (nav?.serviceWorker && serviceWorkerUrl) {
      swTimer = host.setTimeout(() => nav.serviceWorker.register(serviceWorkerUrl).catch(() => {}), workerAfterMs);
    }
    pollTimer = host.setInterval(() => doc?.hidden || ask(), askEveryMs); // a tab nobody looks at asks as they return
    doc?.addEventListener?.('visibilitychange', onVisibility);
  }

  return {
    build,
    ask,
    partGone,
    dispose() {
      host.clearTimeout(swTimer);
      host.clearInterval(pollTimer);
      doc?.removeEventListener?.('visibilitychange', onVisibility);
    },
  };
}
