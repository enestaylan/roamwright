// Generic lazy-scene travel check built on a Roamwright page driver: verifies that approaching scene
// markers does not load any scene script ahead of time, while walking directly onto a marker prepares
// and starts its scene on demand.
//
//   const { runTravelFree } = require('roamwright/tools/travel-free.cjs');
//   const ok = await runTravelFree(driver, { maxMarkers: 6 });
'use strict';

/**
 * Approaches up to `maxMarkers` visible scene markers in the active space, asserts no scene script was
 * fetched ahead of starting, then walks onto the first marker and verifies its scene starts.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {number} [options.maxMarkers=6] Number of nearby markers to test.
 * @param {number} [options.nearOffset=30] Stand-off distance in metres east of each marker.
 * @param {number} [options.settleMs=2500] Wait in milliseconds after moving near each marker.
 * @param {string} [options.address=''] Optional starting route address.
 * @returns {Promise<boolean>} True when no scene loaded early, the walked marker started, and no page errors occurred.
 */
async function runTravelFree(driver, { maxMarkers = 6, nearOffset = 30, settleMs = 2500, address = '' } = {}) {
  const { chromium, shell, BASE, GPU, contract: debug, enter, applyStorage, routeUrl } = driver;
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await applyStorage(ctx, { quality: 'high', muted: '1' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    const url = address ? routeUrl(address, { base: BASE, bust: false }) : BASE;
    await enter(page, url, { waitUntil: 'load', titledMs: 180000 });
    await page.waitForTimeout(2000);

    const held = () =>
      page.evaluate(d => {
        const app = window[d];
        return {
          scripts: app.loadedSceneIds(),
          parts: performance.getEntriesByType('resource').length,
        };
      }, debug);

    const before = await held();
    const near = await page.evaluate(
      ([d, n]) => {
        const app = window[d];
        const here = app.markers.filter(m => m.space === app.space.id && m.g.visible);
        return here.slice(0, n).map(m => ({ id: m.ev.id, x: m.x, z: m.z }));
      },
      [debug, maxMarkers],
    );
    for (const m of near) {
      await page.evaluate(([d, x, z]) => window[d].placePlayer(x, z, 0), [debug, m.x + nearOffset, m.z]);
      await page.waitForTimeout(settleMs);
    }
    const after = await held();
    console.log(`stood ${nearOffset} m from ${near.length} markers (${near.map(m => m.id).join(', ')})`);
    console.log(
      `scripts held before ${before.scripts.length}, after ${after.scripts.length}${after.scripts.length ? ': ' + after.scripts.join(', ') : ''}`,
    );
    let failed = after.scripts.length > before.scripts.length;

    const into = near[0];
    if (into) {
      await page.evaluate(([d, x, z]) => window[d].placePlayer(x, z, 0), [debug, into.x + nearOffset, into.z]);
      await page.waitForTimeout(600);
      await page.evaluate(([d, x, z]) => window[d].placePlayer(x, z, 0), [debug, into.x, into.z]);
      const began = await page
        .waitForFunction(([d, id]) => window[d].director.ev?.id === id && window[d].director.ready, [debug, into.id], { timeout: 60000 })
        .then(
          () => true,
          () => false,
        );
      console.log(`walked into ${into.id}: ${began ? 'its scene began' : 'ITS SCENE DID NOT BEGIN'}`);
      failed ||= !began;
      if (began) await page.evaluate(d => window[d].endScene(), debug);
    }
    if (errors.length) console.log('PAGE ERRORS', errors.join(' | '));
    if (failed || errors.length) {
      console.log('FAILED: a scene was loaded ahead of its start, or a marker did not start its scene');
      return false;
    }
    console.log('ok: nothing of a scene is loaded until it is started');
    return true;
  } finally {
    await browser.close();
  }
}

module.exports = { runTravelFree };
