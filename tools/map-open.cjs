// Measures the frame intervals on the first and second opening of the world map (its key or its button) after a place is up.
// Fails if the first opening's median max frame interval exceeds --limit (default 33 ms; pass --no-fail to record a baseline).
//
//   const { runMapOpen } = require('roamwright/tools/map-open.cjs');
//   const held = await runMapOpen(driver, { argv: ['place/harbour', '--rounds=3'], base2 });
//
// The words of `argv`: `<address> ... [--rounds=3] [--wait=2.5] [--limit=33] [--no-fail] [--quality=high] [--width=1920] [--dsf=2]
// [--trigger=key|button] [--trace=<file>] [--stills=<prefix>]`, or `--phone-script=<file> [--wait=3]` for ios-sim.sh.
'use strict';
const files = require('fs');
const path = require('path');
const { HELD_TRACE_CATEGORIES, readHeldTrace, summarizeHeldFrames, formatHeldFrames } = require('./trace-held.cjs');

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Runs inside the page (both desk Playwright and iPhone simulator init script).
function measureMapOpensInPage({ debugName, waitMs, trigger, framesPerPhase, overMs, reportAddress }) {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const waitFrames = count =>
    new Promise(resolve => {
      let left = count;
      const step = () => (--left <= 0 ? resolve() : requestAnimationFrame(step));
      requestAnimationFrame(step);
    });

  const waitForReady = async () => {
    const start = performance.now();
    while (performance.now() - start < 90000) {
      const app = window[debugName];
      if (app?.state?.mode === 'play' && document.getElementById('b-map')) return app;
      await sleep(100);
    }
    throw new Error('page did not reach play mode');
  };

  const watchWindow = async (label, action, count) => {
    const loafs = [];
    let obs = null;
    if (typeof PerformanceObserver === 'function' && PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) {
      obs = new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          loafs.push({
            duration: +e.duration.toFixed(1),
            blocking: +(e.blockingDuration || 0).toFixed(1),
            scripts: (e.scripts || []).slice(0, 4).map(s => ({
              dur: +s.duration.toFixed(1),
              name: s.invoker || s.sourceFunctionName || s.sourceURL || '',
            })),
          });
        }
      });
      obs.observe({ type: 'long-animation-frame', buffered: false });
    }

    const deltas = [];
    let active = true;
    let t0 = 0;
    let last = performance.now();
    let frameIndex = 0;
    let paintedAt = 0;

    const tick = now => {
      if (!active) return;
      const dt = now - last;
      if (t0 > 0) {
        frameIndex++;
        deltas.push([frameIndex, +dt.toFixed(1), +(now - t0).toFixed(1)]);
        if (dt > overMs) {
          try {
            performance.measure(`held-frame ${label} #${frameIndex} ${dt.toFixed(0)}ms`, { start: last, end: now });
          } catch {}
        }
        const panel = document.getElementById('p-map');
        const canvas = document.querySelector('.wm-sheet');
        if (!paintedAt && panel && !panel.hidden && canvas && canvas.width > 0) paintedAt = now - t0;
      }
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    await waitFrames(6);
    t0 = performance.now();
    action();
    await waitFrames(count);
    active = false;
    obs?.disconnect();

    const maxMs = deltas.reduce((m, d) => Math.max(m, d[1]), 0);
    const over = deltas.filter(d => d[1] > overMs);
    const mapCanvas = document.querySelector('.wm-sheet');
    return {
      label,
      maxMs: +maxMs.toFixed(1),
      paintedMs: +paintedAt.toFixed(1),
      frames: deltas.length,
      canvasSize: mapCanvas ? [mapCanvas.width, mapCanvas.height] : [0, 0],
      over,
      deltas: deltas.slice(0, 12),
      loafs,
    };
  };

  const openMap = () => {
    if (trigger === 'key') {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', key: 'm', bubbles: true }));
    } else {
      document.getElementById('b-map').click();
    }
  };

  const closeMap = () => {
    document.querySelector('#p-map .pf-close').click();
  };

  const run = async () => {
    const app = await waitForReady();
    await sleep(waitMs);
    const pre = await watchWindow('steady', () => {}, 15);
    const open1 = await watchWindow('open1', openMap, framesPerPhase);
    const panel = document.getElementById('p-map');
    if (!panel || panel.hidden) throw new Error('map did not open on first attempt');
    closeMap();
    await waitFrames(20);
    if (!panel.hidden) throw new Error('map did not close between attempts');
    const open2 = await watchWindow('open2', openMap, framesPerPhase);
    if (panel.hidden) throw new Error('map did not open on second attempt');
    const out = {
      address: location.search,
      quality: app.state?.quality ?? '',
      dpr: window.devicePixelRatio,
      viewport: [window.innerWidth, window.innerHeight],
      waitMs,
      pre,
      open1,
      open2,
    };
    window.__mapOpenHitch = out;
    if (reportAddress) {
      fetch(reportAddress, { method: 'POST', body: JSON.stringify(out) }).catch(() => {});
    }
    return out;
  };

  if (reportAddress) {
    run().catch(err => {
      const out = { error: String(err?.message || err) };
      window.__mapOpenHitch = out;
      fetch(reportAddress, { method: 'POST', body: JSON.stringify(out) }).catch(() => {});
    });
    return null;
  }
  return run();
}

function phoneScriptText({ debugName, waitMs, framesPerPhase = 25, overMs = 25 }) {
  return `(${measureMapOpensInPage.toString()})(${JSON.stringify({
    debugName,
    waitMs,
    trigger: 'button',
    framesPerPhase,
    overMs,
    reportAddress: '/__roamwright-report',
  })});\n`;
}

function formatRun(prefix, r) {
  const overStr = items => (items.length ? items.map(d => `#${d[0]}=${d[1]}ms`).join(' ') : 'none');
  const loafStr = items => (items.length ? ' loafs=' + items.map(l => `${l.duration}ms`).join(',') : '');
  return (
    `${prefix} steady=${r.pre.maxMs}ms  open1=${r.open1.maxMs}ms (over25: ${overStr(r.open1.over)}${loafStr(r.open1.loafs)})` +
    `  open2=${r.open2.maxMs}ms (over25: ${overStr(r.open2.over)})  canvas=${r.open1.canvasSize.join('x')}`
  );
}

/**
 * Opens the map twice at each address, on this build and beside it on a second, prints a line for each opening and the middle of the rounds,
 * and writes `<OUT>/map-open.json`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.base2=''] The second build.
 * @returns {Promise<boolean>} Whether the first opening kept within the limit.
 */
async function runMapOpen(driver, { argv = [], base2 = '' } = {}) {
  const flag = (name, fallback = '') => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const has = name => argv.includes(`--${name}`);

  const phoneOut = flag('phone-script');
  if (phoneOut) {
    const waitMs = Math.round(Number(flag('wait', '3')) * 1000);
    files.mkdirSync(path.dirname(path.resolve(phoneOut)), { recursive: true });
    files.writeFileSync(phoneOut, phoneScriptText({ debugName: driver.contract, waitMs }));
    console.log(`wrote phone init script to ${phoneOut} (wait=${waitMs}ms)`);
    return true;
  }

  const addresses = argv.filter(a => !a.startsWith('--'));
  if (!addresses.length) {
    throw new Error('name an address to open the map at');
  }
  const rounds = Number(flag('rounds', '3'));
  const waitMs = Math.round(Number(flag('wait', '2.5')) * 1000);
  const limit = has('no-fail') ? 0 : Number(flag('limit', '33'));
  const quality = flag('quality', 'high');
  const width = Number(flag('width', '1920'));
  const height = Math.round(width * 0.5625);
  const dsf = Number(flag('dsf', '2'));
  const trigger = flag('trigger', 'key');
  const traceArg = flag('trace');
  const stillsArg = flag('stills');
  const bases = base2 ? [driver.BASE, base2] : [driver.BASE];

  files.mkdirSync(driver.OUT, { recursive: true });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const summary = [];
  let failed = false;

  try {
    for (const address of addresses) {
      const byBuild = { this: [], other: [] };
      for (let round = 0; round < rounds; round++) {
        const order = bases.length === 2 && round % 2 === 1 ? [bases[1], bases[0]] : bases;
        for (const base of order) {
          const build = base === driver.BASE ? 'this' : 'other';
          const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf });
          await driver.applyStorage(context, { quality, muted: '1' });
          const page = await context.newPage();
          page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));

          const tracePath =
            traceArg && round === 0 && build === 'this' && address === addresses[0] ? path.resolve(driver.OUT, traceArg) : '';
          const url = driver.routeUrl(address, { base });
          await page.goto(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now() + round);
          await page.waitForFunction(d => window[d]?.state?.mode === 'play', driver.contract, { timeout: 120000 });

          if (tracePath) await browser.startTracing(page, { path: tracePath, screenshots: false, categories: HELD_TRACE_CATEGORIES });
          const result = await page.evaluate(measureMapOpensInPage, {
            debugName: driver.contract,
            waitMs,
            trigger,
            framesPerPhase: 25,
            overMs: 25,
            reportAddress: '',
          });
          if (tracePath) await browser.stopTracing();

          if (stillsArg && round === 0 && build === 'this') {
            const slug = address.replace(/[^a-z0-9]+/gi, '_');
            const outImg = path.resolve(driver.OUT, `${stillsArg}-${slug}.png`);
            await page.screenshot({ path: outImg });
            console.log(`still: ${outImg}`);
          }

          byBuild[build].push(result);
          console.log(formatRun(`${address} [${build} r${round + 1}]`, result));

          if (tracePath) {
            console.log(`trace written to ${tracePath}`);
            const held = summarizeHeldFrames(await readHeldTrace(tracePath), { minMs: 2, tasks: 5 });
            for (const line of formatHeldFrames(held)) console.log(line);
          }
          await context.close();
        }
      }

      for (const build of bases.length === 2 ? ['this', 'other'] : ['this']) {
        const runs = byBuild[build];
        const open1Med = +median(runs.map(r => r.open1.maxMs)).toFixed(1);
        const open1Max = +Math.max(...runs.map(r => r.open1.maxMs)).toFixed(1);
        const open2Med = +median(runs.map(r => r.open2.maxMs)).toFixed(1);
        const steadyMed = +median(runs.map(r => r.pre.maxMs)).toFixed(1);
        const ok = !limit || open1Med <= limit;
        if (build === 'this' && !ok) failed = true;
        const row = { address, build, steadyMed, open1Med, open1Max, open2Med, limit, ok };
        summary.push(row);
        console.log(
          `SUMMARY ${address} [${build}]: steady med ${steadyMed}ms | open1 med ${open1Med}ms (max ${open1Max}ms) | open2 med ${open2Med}ms` +
            (limit ? ` | ${ok ? 'PASS' : 'FAIL'} (limit ${limit}ms)` : ''),
        );
      }
    }
  } finally {
    await driver.closeBrowser(browser, 8000);
  }

  const outJson = path.join(driver.OUT, 'map-open.json');
  files.writeFileSync(outJson, JSON.stringify({ limit, waitMs, quality, width, height, dsf, summary }, null, 2));
  if (failed) console.error(`FAILED: first map opening exceeded ${limit} ms`);
  return !failed;
}

module.exports = { runMapOpen };
