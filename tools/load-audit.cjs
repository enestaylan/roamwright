// Load timing (`runReady`), stalled-load diagnostics (`runLoadDiag`), invalid WebGL program watch (`runGlWatch`),
// ground-shaping first-visit timing (`runShapeTiming`), and cold throttled scene-set fetch timing (`runColdSetFetch`).
'use strict';
const fs = require('fs'),
  path = require('path');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');
const { startSceneInPage } = require('./scene-run.cjs');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

const ENTRY_TRANSITION_MS = 1000;

/** Chrome DevTools / Lighthouse network throttle presets (latency in ms, throughput in bytes/s). */
const NETWORK_PROFILES = {
  slow4g: { latency: 562.5, downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8, uploadThroughput: (750 * 1024 * 0.9) / 8 },
  fast4g: { latency: 165, downloadThroughput: (9 * 1024 * 1024 * 0.9) / 8, uploadThroughput: (1.5 * 1024 * 1024 * 0.9) / 8 },
  none: null,
};

/**
 * Measures step-by-step time to ready and post-entry long frames across rounds, addresses, and optional comparison
 * build, with `--fresh` / `--parallel` shader renewal flags. `--stills` writes each opening view after its entry transition;
 * `--button=<id>` presses another of the title's buttons than `start` (another land's).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.base2='']
 * @param {string} [options.quality='']
 * @param {Function} [options.stillsReady] Page predicate for the addressed first view when `--stills` is used, called with
 *   `{ debugName, shownCard }`: the page's debug object, and the selector of the engine's card while it is up.
 */
async function runReady(driver, { argv = [], base2 = '', quality = '', stillsReady } = {}) {
  driver.longRun(3600);
  const renewal = renewalFlags(argv),
    stills = renewal.rest.includes('--stills'),
    button = (renewal.rest.find(word => word.startsWith('--button=')) || '--button=start').slice('--button='.length),
    args = renewal.rest.filter(word => word !== '--stills' && !word.startsWith('--button=')),
    rounds = +args[0] || 3,
    addresses = args.slice(1),
    bases = [driver.BASE, base2].filter(Boolean);
  if (!addresses.length) addresses.push('');
  const renewShaders = await loadRenewShaders();
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  let load = 0;
  for (const address of addresses) {
    for (let r = 0; r < rounds; r++) {
      for (const base of bases) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
        await ctx.addInitScript(renewShaders, { salt: renewal.fresh ? saltFor(renewal, load++) : 0, parallel: renewal.parallel });
        const page = await ctx.newPage(),
          errs = [];
        page.on('pageerror', e => errs.push(e.message.slice(0, 160)));
        page.on('console', m => (m.type() === 'error' || /WebGL|INVALID/.test(m.text())) && errs.push(m.text().slice(0, 160)));
        if (quality) await driver.applyStorage(page, { quality });
        await page.addInitScript(
          ({ d, button }) => {
            window.__ready = 0;
            window.__gaps = [];
            const watch = setInterval(() => {
              const b = document.getElementById(button);
              if (b && !b.disabled && window[d] && !window.__clicked) {
                window.__clicked = performance.now();
                b.click();
              }
              if (window[d]?.state?.mode !== 'play') return;
              clearInterval(watch);
              window.__ready = performance.now();
              window.__p0 = window[d].renderer.info.programs.length;
              window.__usedAtReady = window[d].renderer.info.programs.filter(p => p.usedTimes > 0).length;
              let last = performance.now();
              const tick = now => {
                window.__gaps.push(Math.round(now - last));
                last = now;
                if (now - window.__ready < 2000) requestAnimationFrame(tick);
              };
              requestAnimationFrame(tick);
            }, 4);
          },
          { d: driver.contract, button },
        );
        await page.goto(base + address + (address.includes('?') ? '&' : '?') + 'v=' + Date.now() + r);
        await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
        if (stills) {
          if (stillsReady)
            await page.waitForFunction(stillsReady, { debugName: driver.contract, shownCard: INFO_CARD_PARTS.shown }, { timeout: 15000 });
          else await page.waitForTimeout(ENTRY_TRANSITION_MS);
          fs.mkdirSync(driver.OUT, { recursive: true });
          const place = (address || 'opening').replace(/[^A-Za-z0-9]+/g, '-'),
            build = base === driver.BASE ? 'this' : 'other',
            file = path.join(driver.OUT, `ready-${place}-${build}-${r + 1}.jpg`);
          await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
          console.log(`written ${file}`);
        }
        await page.waitForFunction(() => window.__ready && performance.now() - window.__ready > 2200, null, { timeout: 120000 });
        const out = await page.evaluate(d => {
          const app = window[d];
          return {
            ready: app.loadTimes.ready,
            open: Math.round(window.__ready),
            steps: app.loadTimes.map(s => s[1]),
            names: app.loadTimes.map(s => s[0].slice(0, 12) + ' ' + s[1]),
            gaps: window.__gaps.filter(g => g > 40),
            programs: window.__p0 + ' at ready, ' + app.renderer.info.programs.length + ' 2 s later',
            post: app.post.on,
            direct: app.env.direct,
            quality: app.state.quality,
          };
        }, driver.contract);
        console.log(
          (base === driver.BASE ? 'this  ' : 'other ') +
            (address || (button === 'start' ? '/' : '#' + button)).padEnd(18) +
            (renewal.fresh ? ' first visit' : ''),
          'ready',
          String(out.ready).padStart(5),
          'open to world',
          String(out.open).padStart(5),
          'steps',
          String(out.steps.reduce((a, b) => a + b, 0)).padStart(5),
          JSON.stringify(out.names),
          'long frames after',
          JSON.stringify(out.gaps),
          'programs',
          out.programs,
          out.quality,
          'post',
          out.post,
          errs.length ? 'ERRORS ' + JSON.stringify(errs.slice(0, 4)) : '',
        );
        await ctx.close();
      }
    }
  }
  await browser.close();
}

/**
 * Diagnoses a page load even if it stalls before becoming ready, printing console errors/warnings, the last
 * loading-bar step, and the page's diagnostic log.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {number} [options.waitSeconds=90]
 * @param {string} [options.quality='high']
 * @param {string} [options.defaultLabel='the title’s land']
 */
async function runLoadDiag(driver, { address = '', waitSeconds = 90, quality = 'high', defaultLabel = 'the title’s land' } = {}) {
  const waitSec = Math.min(600, Math.max(10, +waitSeconds || 90));
  const mostKept = 40;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await driver.applyStorage(context, { muted: '1', quality });
  const page = await context.newPage(),
    said = [],
    note = (kind, text, where) => {
      if (said.length < mostKept) said.push({ kind, text: text.slice(0, 600), where });
    };
  page.on('pageerror', e => note('page error', e.message + '\n' + (e.stack || '').split('\n').slice(1, 7).join('\n'), ''));
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning') {
      const at = m.location();
      note(m.type(), m.text(), at.url ? `${at.url.split('/').pop()}:${at.lineNumber}` : '');
    }
  });

  const began = Date.now();
  await page.goto(driver.routeUrl(address), { waitUntil: 'domcontentloaded' });
  const world = () =>
    page.waitForFunction(d => window[d]?.state?.mode === 'play', driver.contract, { polling: 500, timeout: waitSec * 1000 });
  let ready = true;
  if (address) await world().catch(() => (ready = false));
  else {
    await page
      .waitForFunction(() => !document.getElementById('t-enter')?.hidden, null, { timeout: waitSec * 1000 })
      .catch(() => (ready = false));
    if (ready) {
      await page.evaluate(() => document.getElementById('start').click());
      await world().catch(() => (ready = false));
    }
  }
  const seconds = ((Date.now() - began) / 1000).toFixed(1);

  if (ready) console.log(`READY after ${seconds} s (${address || defaultLabel}, quality ${quality})`);
  else {
    console.log(`NOT READY after ${seconds} s (${address || defaultLabel}, quality ${quality})`);
    const stopped = await page
      .evaluate(
        d => ({
          mode: window[d]?.state?.mode ?? '(no engine)',
          step: document.getElementById('load-text')?.textContent ?? '',
          full: document.getElementById('load-bar')?.style.width ?? '',
          onPage: document.body.classList.contains('crossing') ? 'the loading page' : 'some other page',
        }),
        driver.contract,
      )
      .catch(() => ({ mode: 'the page did not answer' }));
    console.log(`  mode ${stopped.mode}; last step "${stopped.step ?? ''}" at ${stopped.full ?? '?'} of the bar; ${stopped.onPage ?? ''}`);
  }
  for (const s of said) console.log(`${s.kind.toUpperCase()}: ${s.text}${s.where ? `\n  at ${s.where}` : ''}`);
  if (!said.length) console.log('nothing was said on the console');
  await driver.printLog(page);
  await browser.close();
  return { ready, seconds: +seconds, said };
}

/**
 * Watches `gl.getProgramParameter` for calls made on deleted/invalid WebGLProgram handles and prints stacks and
 * WebGL console warnings.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {number} [options.waitMs=8000]
 */
async function runGlWatch(driver, { address = '', waitMs = 8000 } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 800 } });
  await driver.applyStorage(ctx, { quality: 'high' });
  await ctx.addInitScript(() => {
    window.__bad = [];
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const own = C.prototype.getProgramParameter;
      C.prototype.getProgramParameter = function (p, what) {
        if (!this.isProgram(p) && window.__bad.length < 12)
          window.__bad.push(what + ' ' + new Error().stack.split('\n').slice(2, 9).join(' | '));
        return own.call(this, p, what);
      };
    }
  });
  const page = await ctx.newPage();
  page.on('console', m => /WebGL|INVALID/.test(m.text()) && console.log('CONSOLE', m.type(), m.text().slice(0, 160)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(+waitMs);
  const bad = await page.evaluate(() => window.__bad);
  for (const b of bad) console.log('BAD', b);
  await driver.closeBrowser(browser);
  return bad;
}

/**
 * Parses CLI arguments for `runShapeTiming`: `<rounds> <address...>`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ rounds: number, paths: string[] }}
 */
function parseShapeArgs(argv = []) {
  const [rounds = '1', ...paths] = argv;
  return { rounds: +rounds || 1, paths: paths.length ? paths : [''] };
}

/**
 * Reads the terrain-shaping step duration and total ready time from `window[debug].loadTimes`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, stepPattern?: string }} arg
 * @returns {{ shape: number|undefined, ready: number }}
 */
function readShapeTimeInPage({ debug, stepPattern = '^Shaping' }) {
  const lt = window[debug].loadTimes;
  const re = new RegExp(stepPattern);
  return {
    shape: lt.find(([name]) => re.test(name))?.[1],
    ready: Math.round(lt.ready),
  };
}

/**
 * Formats the summary line for one address in `runShapeTiming`.
 *
 * @param {string} routePath Route address.
 * @param {{ shape: number[], ready: number[] }} record Measured shaping and ready times in ms.
 * @returns {string}
 */
function formatShapeSummary(routePath, record) {
  return `${routePath} shaping: least ${Math.min(...record.shape)} of ${record.shape.join(' ')} | ready: least ${Math.min(...record.ready)} of ${record.ready.join(' ')}`;
}

/**
 * Measures the ground-shaping step and total time-to-ready on fresh browser contexts across rounds and addresses.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<rounds> <address...>`).
 * @param {string} [options.stepPattern='^Shaping'] Regex source matching the shaping step name in `loadTimes`.
 * @returns {Promise<Record<string, { shape: number[], ready: number[] }>>}
 */
async function runShapeTiming(driver, { argv = [], stepPattern = '^Shaping' } = {}) {
  const { rounds, paths } = parseShapeArgs(argv);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const out = {};
  for (let r = 0; r < rounds; r++) {
    for (const routePath of paths) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
      const page = await ctx.newPage();
      page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
      await driver.enter(page, driver.routeUrl(routePath));
      await page.waitForTimeout(1500);
      const t = await page.evaluate(readShapeTimeInPage, { debug, stepPattern });
      (out[routePath] ??= { shape: [], ready: [] }).shape.push(t.shape);
      out[routePath].ready.push(t.ready);
      await ctx.close();
    }
  }
  for (const [routePath, record] of Object.entries(out)) console.log(formatShapeSummary(routePath, record));
  await driver.closeBrowser(browser);
  return out;
}

/**
 * Parses CLI arguments for `runColdSetFetch`: `<address> <profile: fast4g | slow4g | none> <set id>...`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ address: string, profile: string, sets: string[] }}
 */
function parseColdSetArgs(argv = []) {
  const [address = '', profile = 'none', ...sets] = argv;
  return { address, profile, sets };
}

/**
 * Looks up the first catalog event id that uses a given lazy set id.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, setId: string }} arg
 * @returns {string|undefined}
 */
function findEventBySetInPage({ debug, setId }) {
  return window[debug].scenes.find(scene => scene.set === setId)?.id;
}

/**
 * Checks whether the scene director has begun the requested event id.
 * Passed to `page.waitForFunction`; must remain self-contained.
 *
 * @param {{ debug: string, id: string }} arg
 * @returns {boolean}
 */
function waitSceneActiveInPage({ debug, id }) {
  return window[debug].director.ev?.id === id;
}

/**
 * Formats the summary headline and per-script rows for one cold scene-set fetch measurement.
 *
 * @param {string} setId Lazy set identifier.
 * @param {string|undefined} eventId Scene event identifier.
 * @param {string} profile Throttle profile name.
 * @param {boolean} began Whether the scene began within the timeout.
 * @param {number} seconds Elapsed wall-clock seconds from start to scene begin.
 * @param {Array<{ url: string, start: number, end?: number, bytes?: number }>} requests Recorded network requests.
 * @returns {{ headline: string, rows: string[], bytes: number }}
 */
function formatColdSetReport(setId, eventId, profile, began, seconds, requests) {
  const first = requests.length ? Math.min(...requests.map(r => r.start)) : 0;
  const scripts = requests.filter(r => /\.js$/.test(r.url));
  const rows = scripts.map(r => `${r.url} ${r.bytes ?? '?'} B, done at ${r.end ? (r.end - first).toFixed(2) : '?'} s`);
  const bytes = scripts.reduce((s, r) => s + (r.bytes || 0), 0);
  const headline = `${setId} (scene ${eventId}, ${profile}): ${began ? 'began' : 'did NOT begin'} ${seconds.toFixed(2)} s after the start; scripts ${bytes} B on the wire`;
  return { headline, rows, bytes };
}

/**
 * Measures cold scene-set fetch latency and wire bytes over an emulated network profile after entering the world.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<address> <profile> <setId...>`).
 * @param {string} [options.publishedHost=''] Optional published hostname where routes use `<BASE><address>/` instead of `?r=`.
 * @param {Record<string, object|null>} [options.profiles=NETWORK_PROFILES] Network throttle profiles.
 * @returns {Promise<Array<{ set: string, eventId: string|undefined, began: boolean, seconds: number, bytes: number }>>}
 */
async function runColdSetFetch(driver, { argv = [], publishedHost = '', profiles = NETWORK_PROFILES } = {}) {
  const { address, profile, sets } = parseColdSetArgs(argv);
  const debug = driver.contract;
  const url = publishedHost && driver.BASE.includes(publishedHost) ? driver.BASE + address + '/' : driver.BASE + '?r=' + address;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const results = [];
  for (const setId of sets) {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await driver.applyStorage(page, { quality: 'medium' });
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    await driver.enter(page, url);
    await page.waitForTimeout(4000);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    if (profiles[profile]) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...profiles[profile] });
    const requests = new Map();
    cdp.on('Network.requestWillBeSent', e => requests.set(e.requestId, { url: e.request.url.split('/').pop(), start: e.timestamp }));
    cdp.on('Network.loadingFinished', e => {
      const r = requests.get(e.requestId);
      if (r) Object.assign(r, { end: e.timestamp, bytes: e.encodedDataLength });
    });
    const ev = await page.evaluate(findEventBySetInPage, { debug, setId });
    const wall0 = Date.now();
    await page.evaluate(startSceneInPage, { debug, id: ev });
    const began = await page.waitForFunction(waitSceneActiveInPage, { debug, id: ev }, { timeout: 120000, polling: 50 }).then(
      () => true,
      () => false,
    );
    const seconds = (Date.now() - wall0) / 1000;
    const report = formatColdSetReport(setId, ev, profile, began, seconds, [...requests.values()]);
    console.log(report.headline);
    for (const row of report.rows) console.log('   ', row);
    results.push({ set: setId, eventId: ev, began, seconds, bytes: report.bytes });
    await ctx.close();
  }
  await browser.close();
  return results;
}

module.exports = {
  NETWORK_PROFILES,
  findEventBySetInPage,
  formatColdSetReport,
  formatShapeSummary,
  parseColdSetArgs,
  parseShapeArgs,
  readShapeTimeInPage,
  runColdSetFetch,
  runGlWatch,
  runLoadDiag,
  runReady,
  runShapeTiming,
  waitSceneActiveInPage,
};
