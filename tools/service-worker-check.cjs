// Generic published-layout service worker checks built on a Roamwright page driver:
// - `runServiceWorkerCheck`: verifies SW takeover, second-visit cache hits, and offline reload.
// - `runServiceWorkerSetsCheck`: verifies a played lazy scene set opens offline, an unplayed set does not,
//   and the played set remains available offline after a newer published build replaces the served folder.
//
//   const { runServiceWorkerCheck, runServiceWorkerSetsCheck } = require('roamwright/tools/service-worker-check.cjs');
'use strict';
const fs = require('fs');
const path = require('path');

/**
 * Checks service-worker registration, second-visit caching, and offline reopening on a published site layout.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.filesCache] Cache name holding static assets (default: `<storagePrefix>-files`).
 * @param {string} [options.pagesCache] Cache name holding HTML pages (default: `<storagePrefix>-pages`).
 * @param {string} [options.otherAddress=''] Optional unvisited route tested while offline.
 * @returns {Promise<void>}
 */
async function runServiceWorkerCheck(driver, { filesCache, pagesCache, otherAddress = '' } = {}) {
  const { chromium, shell, BASE, GPU, contract: debug, storagePrefix, enter: enterWorld } = driver;
  const filesStore = filesCache || `${storagePrefix}-files`;
  const pagesStore = pagesCache || `${storagePrefix}-pages`;
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 700 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
    const enter = () => enterWorld(page, null);

    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await enter();
    await page.waitForTimeout(9000);
    console.log(
      'first visit',
      JSON.stringify(
        await page.evaluate(
          async ([fStore, pStore]) => ({
            controlled: !!navigator.serviceWorker.controller,
            stores: await caches.keys(),
            files: (await (await caches.open(fStore)).keys()).map(r => new URL(r.url).pathname.split('/').slice(-2).join('/')),
            pages: (await (await caches.open(pStore)).keys()).map(r => new URL(r.url).pathname),
          }),
          [filesStore, pagesStore],
        ),
      ),
    );

    await page.reload({ waitUntil: 'domcontentloaded' });
    await enter();
    await page.waitForTimeout(2500);
    console.log(
      'second visit',
      JSON.stringify(
        await page.evaluate(d => {
          const app = window[d];
          return {
            mode: app.state.mode,
            steps: app.loadTimes.map(s => s[1]),
            fromNetwork: performance
              .getEntriesByType('resource')
              .filter(e => e.transferSize > 0)
              .map(e => e.name.split('/').slice(-1)[0] + ':' + e.transferSize),
          };
        }, debug),
      ),
    );
    console.log(
      'pages kept',
      JSON.stringify(
        await page.evaluate(async pStore => (await (await caches.open(pStore)).keys()).map(r => new URL(r.url).pathname), pagesStore),
      ),
    );

    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await enter();
    await page.waitForTimeout(2500);
    console.log('offline', JSON.stringify(await page.evaluate(d => ({ mode: window[d].state.mode, space: window[d].space.id }), debug)));

    if (otherAddress) {
      await page
        .goto(BASE + otherAddress, { waitUntil: 'domcontentloaded' })
        .then(() => enter())
        .then(() => page.waitForTimeout(2500))
        .then(
          async () =>
            console.log(
              'offline, another address',
              JSON.stringify(await page.evaluate(d => ({ mode: window[d].state.mode, space: window[d].space.id }), debug)),
            ),
          e => console.log('offline, an address never visited:', e.message.split('\n')[0]),
        );
    }
  } finally {
    await browser.close();
  }
}

/**
 * Checks that a lazy scene set played once remains playable offline both before and after swapping in a newer build
 * (`<siteSubdir>-b/` beside `<siteSubdir>/` in `serveDir`), while an unplayed set stays unavailable offline.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.serveDir Directory containing `<siteSubdir>/` and `<siteSubdir>-b/`.
 * @param {string} options.siteSubdir Published subdirectory name (e.g. `'world'`).
 * @param {string} options.startAddress Relative route address to enter (e.g. `'location/harbour/'`).
 * @param {string} options.playedId Scene id played online before going offline.
 * @param {string} options.neverId Scene id never played online.
 * @param {string} [options.filesCache] Cache name holding static assets (default: `<storagePrefix>-files`).
 * @param {string} [options.pagesCache] Cache name holding HTML pages (default: `<storagePrefix>-pages`).
 * @param {string} [options.routePrefix='location/'] Route prefix stripped when computing the published site root.
 * @returns {Promise<void>}
 */
async function runServiceWorkerSetsCheck(
  driver,
  { serveDir, siteSubdir, startAddress, playedId, neverId, filesCache, pagesCache, routePrefix = 'location/' },
) {
  const { chromium, shell, BASE, GPU, contract: debug, storagePrefix, enter: enterWorld } = driver;
  const filesStore = filesCache || `${storagePrefix}-files`;
  const pagesStore = pagesCache || `${storagePrefix}-pages`;
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    const cdp = await ctx.newCDPSession(page);
    const versions = [];
    cdp.on('ServiceWorker.workerVersionUpdated', e =>
      e.versions.forEach(v => versions.push(`${v.versionId} ${v.status} ${v.runningStatus}`)),
    );
    cdp.on('ServiceWorker.workerErrorReported', e => console.log('WORKER ERROR', JSON.stringify(e.errorMessage).slice(0, 300)));
    await cdp.send('ServiceWorker.enable');

    const open = async () => {
      await enterWorld(page, BASE + startAddress);
      await page.waitForTimeout(2000);
    };
    const play = async id => {
      const t0 = Date.now();
      await page.evaluate(([d, i]) => window[d].startScene(i), [debug, id]);
      const began = await page
        .waitForFunction(([d, i]) => window[d].director.ev?.id === i && window[d].director.t > 0.5, [debug, id], { timeout: 40000 })
        .then(
          () => true,
          () => false,
        );
      const s = ((Date.now() - t0) / 1000).toFixed(1);
      await page.evaluate(d => window[d].director.ev && window[d].endScene(), debug).catch(() => {});
      await page.waitForTimeout(1500);
      return `${id}: ${began ? 'began' : 'did NOT begin'} (${s} s)`;
    };
    const kept = () =>
      page.evaluate(
        async ([fStore, pStore, prefix]) => {
          const idx = location.pathname.indexOf(prefix);
          const root = idx >= 0 ? location.pathname.slice(0, idx) : location.pathname;
          const keptBuilds = await (await (await caches.open(pStore)).match(root + 'kept-builds'))?.json();
          return {
            controller: navigator.serviceWorker.controller?.scriptURL.split('/').pop(),
            build: (await (await fetch(root + 'version.json', { cache: 'no-store' }).catch(() => null))?.json().catch(() => null))?.build,
            used: await (await (await caches.open(pStore)).match(root + 'used-parts'))?.json(),
            files: (await (await caches.open(fStore)).keys()).length,
            workers: await navigator.serviceWorker
              .getRegistration()
              .then(r => r && ['installing', 'waiting', 'active'].map(k => k + ':' + (r[k] ? r[k].state : '-')).join(' ')),
            activeBuild: keptBuilds?.at(-1),
            keptBuilds,
            builds: [
              ...new Set(
                (await (await caches.open(fStore)).keys()).map(r => new URL(r.url).pathname.match(/app-([0-9a-f]+)/)?.[1]).filter(Boolean),
              ),
            ],
          };
        },
        [filesStore, pagesStore, routePrefix],
      );

    console.log('-- online, build A');
    await open();
    await page.waitForTimeout(8000);
    console.log(await play(playedId));
    console.log('kept', JSON.stringify(await kept()));

    console.log('-- offline, build A');
    await ctx.setOffline(true);
    await open();
    console.log(await play(playedId));
    console.log(await play(neverId), '(never played: should not begin)');
    await ctx.setOffline(false);

    console.log('-- online, build B swapped in');
    const liveDir = path.join(serveDir, siteSubdir);
    const savedA = path.join(serveDir, `${siteSubdir}-a`);
    const stagedB = path.join(serveDir, `${siteSubdir}-b`);
    fs.renameSync(liveDir, savedA);
    fs.renameSync(stagedB, liveDir);
    const now = new Date();
    const touch = dir =>
      fs
        .readdirSync(dir, { withFileTypes: true })
        .forEach(e => (e.isDirectory() ? touch : f => fs.utimesSync(f, now, now))(path.join(dir, e.name)));
    touch(liveDir);
    try {
      await open();
      console.log('kept at once', JSON.stringify(await kept()));
      await page.waitForTimeout(15000);
      console.log('kept 15 s later', JSON.stringify(await kept()));
      console.log(
        'update asked by the tool',
        await page.evaluate(() =>
          navigator.serviceWorker
            .getRegistration()
            .then(r => r.update())
            .then(
              () => 'ok',
              e => 'error ' + e.message,
            ),
        ),
      );
      await page.waitForTimeout(10000);
      console.log('kept after it', JSON.stringify(await kept()));
      console.log('versions seen', [...new Set(versions)].join(' | '));
      console.log('-- offline, build B (the set was never fetched under B)');
      await ctx.setOffline(true);
      await open();
      console.log(
        'page build',
        await page.evaluate(
          () =>
            [...document.querySelectorAll('script[src],link[rel=modulepreload]')]
              .map(e => e.src || e.href)
              .find(h => /app-/.test(h))
              ?.match(/app-([0-9a-f]+)/)[1],
        ),
      );
      console.log(await play(playedId));
      console.log(await play(neverId), '(never played: should not begin)');
    } finally {
      fs.renameSync(liveDir, stagedB);
      fs.renameSync(savedA, liveDir);
    }
  } finally {
    await browser.close();
  }
}

module.exports = { runServiceWorkerCheck, runServiceWorkerSetsCheck };
