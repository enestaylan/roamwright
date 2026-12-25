// Generic published-build freshness and live-renewal checks built on a Roamwright page driver:
// - `runFreshnessCheck`: verifies a newer published `version.json` informs an active world once without reloading,
//   while reloading immediately on the title screen.
// - `runRenewalCheck`: verifies a page that learns of a newer build renews in place at the visitor's position without
//   triggering a second renewal loop.
//
//   const { runFreshnessCheck, runRenewalCheck } = require('roamwright/tools/build-freshness.cjs');
'use strict';

/**
 * Tests build-freshness notifications in the active world and automatic reload on the title screen.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address=''] Relative route address to test in-world freshness.
 * @param {string} [options.titleId='t-enter'] Title-screen wrapper element id.
 * @param {string} [options.toastPattern='newer build'] Substring/regex pattern matched on the toast text.
 * @returns {Promise<void>}
 */
async function runFreshnessCheck(driver, { address = '', titleId = 't-enter', toastPattern = 'newer build' } = {}) {
  const { chromium, shell, BASE, GPU, contract: debug, applyStorage, closeBrowser } = driver;
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 700 } });
    await applyStorage(ctx, { muted: '1' });
    const page = await ctx.newPage();
    let loads = 0;
    let out = false;
    page.on('load', () => loads++);
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
    await ctx.route('**/version.json*', route =>
      out ? route.fulfill({ contentType: 'application/json', body: '{"build":"ffffffffff"}' }) : route.continue(),
    );
    const titled = () => page.waitForFunction(id => !document.getElementById(id)?.hidden, titleId, { timeout: 120000 });
    const back = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const toast = () =>
      page.evaluate(pattern => {
        const re = new RegExp(pattern);
        return (
          [...document.querySelectorAll('body *')]
            .filter(e => !e.children.length && re.test(e.textContent))
            .map(e => e.textContent.trim())[0] || null
        );
      }, toastPattern);

    await page.goto(BASE + address, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(d => window[d]?.state?.mode === 'play', debug, { timeout: 180000 });
    await page.waitForTimeout(3000);
    const before = loads;
    out = true;
    await back();
    await page.waitForTimeout(2500);
    const line = await toast();
    await page.waitForTimeout(6000);
    await back();
    await page.waitForTimeout(4000);
    console.log(
      'in the world',
      JSON.stringify({ reloads: loads - before, mode: await page.evaluate(d => window[d].state.mode, debug), told: line }),
    );

    out = false;
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await titled();
    const atTitle = loads;
    out = true;
    await back();
    await page.waitForTimeout(6000);
    await titled();
    console.log('on the title page', JSON.stringify({ reloads: loads - atTitle }));
  } finally {
    await closeBrowser(browser);
  }
}

/**
 * Tests that an open page encountering a new `version.json` build renews in place at the player's position and does not loop.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.placeKey=''] Optional generic place id whose anchor precedes the test move before renewal.
 * @param {number} [options.dx=60] East offset in metres applied before triggering renewal.
 * @param {number} [options.dz=40] South offset in metres applied before triggering renewal.
 * @param {number} [options.yaw=1.2] Facing angle in radians set before renewal.
 * @param {string} [options.renewedKey] sessionStorage key holding the renewed build id (default: `<storagePrefix>:renewed`).
 * @param {string} [options.busyClass='crossing-busy'] Body class present while renewal crossing is in progress.
 * @returns {Promise<void>}
 */
async function runRenewalCheck(driver, { placeKey = '', dx = 60, dz = 40, yaw = 1.2, renewedKey, busyClass = 'crossing-busy' } = {}) {
  const { chromium, shell, BASE, GPU, contract: debug, storagePrefix, enter } = driver;
  const sessionKey = renewedKey || `${storagePrefix}:renewed`;
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
    await enter(page, BASE);
    await page.waitForTimeout(3500);
    const before = await page.evaluate(
      ({ d, key, ox, oz, heading }) => {
        const app = window[d];
        const place = key && app.findPlace(key);
        const anchor = place ? place.at : app.player;
        app.placePlayer(anchor.x + ox, anchor.z + oz, heading);
        const real = window.fetch;
        window.fetch = (u, o) =>
          String(u).includes('version.json') ? Promise.resolve(new Response('{"build":"feedfacecafe"}')) : real(u, o);
        document.dispatchEvent(new Event('visibilitychange'));
        return {
          x: Math.round(app.player.x),
          z: Math.round(app.player.z),
          script: document.querySelector('script[type=module]').src.split('/').slice(-2).join('/'),
        };
      },
      { d: debug, key: placeKey, ox: dx, oz: dz, heading: yaw },
    );
    console.log('before', JSON.stringify(before));
    await page.waitForTimeout(3000);
    await page.waitForFunction(
      ([d, busy]) => window[d] && window[d].state.mode === 'play' && !document.body.classList.contains(busy),
      [debug, busyClass],
      { timeout: 120000 },
    );
    await page.waitForTimeout(6000);
    console.log(
      'after',
      JSON.stringify(
        await page.evaluate(
          ([d, sKey]) => ({
            x: Math.round(window[d].player.x),
            z: Math.round(window[d].player.z),
            mode: window[d].state.mode,
            renewedFor: sessionStorage.getItem(sKey),
            loads: performance.getEntriesByType('navigation')[0].type,
          }),
          [debug, sessionKey],
        ),
      ),
    );
    await page.waitForTimeout(8000);
    console.log(
      'no second renewal',
      JSON.stringify(await page.evaluate(d => ({ mode: window[d].state.mode, x: Math.round(window[d].player.x) }), debug)),
    );
  } finally {
    await browser.close();
  }
}

module.exports = { runFreshnessCheck, runRenewalCheck };
