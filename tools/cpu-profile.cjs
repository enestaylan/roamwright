// Shared CDP V8 CPU profiler helpers and startup-profile runners used across startup, arrival, jump, scene,
// and first-draw tools.
'use strict';

const IDLE_NAMES = new Set(['(idle)', '(program)', '(garbage collector)']);

function buildParentMap(profile) {
  const byId = new Map(profile.nodes.map(n => [n.id, n])),
    parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  return { byId, parent };
}

/**
 * Formats a V8 CPU profile call frame label in one of three styles:
 * - `'file'`: `fn file.js:line`
 * - `'col'`: `fn file.js:line:col`
 * - `'short'`: `fn:line` (plus `@file col N` for non-localhost URLs)
 *
 * @param {object} node V8 CPU profile node.
 * @param {'file'|'col'|'short'|'zero'} [style='file']
 * @returns {string}
 */
function formatCallFrame(node, style = 'file') {
  const f = node.callFrame,
    fn = f.functionName || '(anon)',
    file = (f.url || '').split('/').pop().split('?')[0] || '';
  if (style === 'short') {
    return (
      fn +
      ':' +
      (f.lineNumber + 1) +
      ((f.url || '').startsWith('http://localhost:') || !f.url ? '' : ' @' + f.url.split('/').pop() + ' col ' + f.columnNumber)
    );
  }
  if (style === 'col') return `${fn} ${file}:${f.lineNumber + 1}:${f.columnNumber + 1}`;
  if (style === 'zero') return `${fn} ${file}:${f.lineNumber}`;
  return `${fn} ${file}:${f.lineNumber + 1}`;
}

/**
 * Enables and starts the CDP V8 CPU profiler on a session.
 *
 * @param {object} cdp Playwright CDP session.
 * @param {number} [intervalUs=200] Sampling interval in microseconds.
 */
async function startCpuProfile(cdp, intervalUs = 200) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: intervalUs });
  await cdp.send('Profiler.start');
}

/**
 * Stops the CDP V8 CPU profiler and returns the raw V8 profile object.
 *
 * @param {object} cdp Playwright CDP session.
 * @returns {Promise<object>}
 */
async function stopCpuProfile(cdp) {
  const { profile } = await cdp.send('Profiler.stop');
  return profile;
}

/**
 * Summarizes self time and inclusive (total) time per function from a V8 CPU profile, optionally filtering by
 * caller name (`under`), time window (`windowStartMs`..`windowEndMs` relative to `originUs`), or excluding idle frames.
 *
 * @param {object} profile Raw CDP `Profiler.stop` profile.
 * @param {object} [options]
 * @param {string} [options.under] Restrict self-time aggregation to samples whose call stack contains this function name.
 * @param {'file'|'col'|'short'|'zero'} [options.style='file']
 * @param {boolean} [options.excludeIdle=false]
 * @param {number} [options.originUs] Reference timestamp in microseconds for `windowStartMs` / `windowEndMs`.
 * @param {number} [options.windowStartMs=-Infinity]
 * @param {number} [options.windowEndMs=Infinity]
 * @returns {{ self: Array<[string, number]>, total: Array<[string, number]>, totalMs: number }}
 */
function summarizeCpuProfile(
  profile,
  { under = '', style = 'file', excludeIdle = false, originUs, windowStartMs = -Infinity, windowEndMs = Infinity } = {},
) {
  const { byId, parent } = buildParentMap(profile);
  const self = new Map(),
    total = new Map();
  const dt = profile.timeDeltas || [],
    samples = profile.samples || [];

  const inside = id => {
    for (let p = id; p; p = parent.get(p)) if (byId.get(p)?.callFrame?.functionName === under) return true;
    return false;
  };

  let tUs = profile.startTime || 0,
    totalMs = 0;
  for (let i = 0; i < samples.length; i++) {
    tUs += dt[i] || 0;
    if (originUs !== undefined) {
      const relMs = (tUs - originUs) / 1000;
      if (relMs < windowStartMs || relMs > windowEndMs) continue;
    }
    const id = samples[i],
      node = byId.get(id);
    if (!node) continue;
    if (excludeIdle && IDLE_NAMES.has(node.callFrame.functionName)) continue;
    if (under && !inside(id)) continue;
    const ms = (originUs !== undefined ? (dt[i + 1] ?? 200) : dt[i] || 0) / 1000;
    const key = formatCallFrame(node, style);
    self.set(key, (self.get(key) || 0) + ms);
    totalMs += ms;
    const seen = new Set();
    for (let p = id; p; p = parent.get(p)) {
      const pk = formatCallFrame(byId.get(p), style);
      if (seen.has(pk)) continue;
      seen.add(pk);
      total.set(pk, (total.get(pk) || 0) + ms);
    }
  }
  const sortDesc = map => [...map].sort((a, b) => b[1] - a[1]);
  return { self: sortDesc(self), total: sortDesc(total), totalMs };
}

/**
 * Finds the longest contiguous stretches of non-idle CPU samples separated by pauses exceeding `pauseMs`,
 * returning inclusive and self-time breakdowns for each stretch.
 *
 * @param {object} profile Raw CDP `Profiler.stop` profile.
 * @param {object} [options]
 * @param {number} [options.offsetMs=0] Start offset subtracted from sample timestamps (e.g. navigation-to-entry delta).
 * @param {number} [options.pauseMs=4] Idle pause duration that terminates a stretch.
 * @param {number} [options.limit=3] Maximum number of stretches returned, longest first.
 * @returns {Array<{ busyMs: number, atMs: number, incl: Array<[string, number]>, own: Array<[string, number]> }>}
 */
function findBusyStretches(profile, { offsetMs = 0, pauseMs = 4, limit = 3 } = {}) {
  const { byId, parent } = buildParentMap(profile);
  const dt = profile.timeDeltas || [],
    samples = profile.samples || [];
  const isIdle = id => {
    const fn = byId.get(id)?.callFrame?.functionName || '';
    return fn === '(idle)' || fn === '(program)';
  };
  let at = -offsetMs;
  const when = samples.map((_, i) => (at += (dt[i] || 0) / 1000));
  const runs = [];
  let run = null,
    pause = 0;
  for (let i = 0; i < samples.length; i++) {
    if (when[i] <= 0) continue;
    const id = samples[i],
      ms = Math.min(when[i], (dt[i] || 0) / 1000);
    if (isIdle(id)) {
      pause += ms;
      if (run && pause > pauseMs) {
        runs.push(run);
        run = null;
      }
      continue;
    }
    pause = 0;
    if (!run) run = [i, i, 0];
    run[1] = i;
    run[2] += ms;
  }
  if (run) runs.push(run);
  return runs
    .sort((x, y) => y[2] - x[2])
    .slice(0, limit)
    .map(([a, b, busy]) => {
      const incl = new Map(),
        own = new Map();
      for (let i = a; i <= b; i++) {
        const id = samples[i],
          ms = Math.min(when[i], (dt[i] || 0) / 1000);
        if (isIdle(id)) continue;
        const k0 = formatCallFrame(byId.get(id), 'file');
        own.set(k0, (own.get(k0) || 0) + ms);
        const seen = new Set();
        for (let p = id; p; p = parent.get(p)) {
          const k = formatCallFrame(byId.get(p), 'file');
          if (!seen.has(k)) {
            seen.add(k);
            incl.set(k, (incl.get(k) || 0) + ms);
          }
        }
      }
      return {
        busyMs: busy,
        atMs: when[a],
        incl: [...incl].filter(([k, ms]) => ms >= busy * 0.06 && !/^\(root\)/.test(k)).sort((x, y) => y[1] - x[1]),
        own: [...own].sort((x, y) => y[1] - x[1]),
      };
    });
}

/**
 * Profiles page start-up up to the title screen (or direct crossing), printing self time by function.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.url]
 * @param {string} [options.under=''] Optional caller filter.
 */
async function runStartupProfile(driver, { url, under = '' } = {}) {
  const targetUrl = url || driver.routeUrl('');
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
  const cdp = await page.context().newCDPSession(page);
  await startCpuProfile(cdp, 200);
  await page.goto(targetUrl);
  await page.waitForFunction(() => !document.getElementById('t-enter')?.hidden || document.body.classList.contains('crossing'), null, {
    timeout: 180000,
  });
  const profile = await stopCpuProfile(cdp);
  console.log('loadTimes', JSON.stringify(await page.evaluate(d => window[d].loadTimes, driver.contract)));
  const summary = summarizeCpuProfile(profile, { under, style: 'short' });
  console.log((under || 'all') + ' total ms', Math.round(summary.totalMs));
  for (const [k, ms] of summary.self.slice(0, 28)) console.log(String(Math.round(ms)).padStart(6), k);
  await browser.close();
  return summary;
}

/**
 * Profiles page start-up and prints inclusive and self times for functions matching a regex pattern.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {RegExp} [options.pattern]
 * @param {number} [options.rounds=1]
 */
async function runInclusiveProfile(
  driver,
  { address = '', pattern = /^(build|raise|plan|batch|lay|people|colour|update|begin|prepare)/, rounds = 1 } = {},
) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  for (let r = 0; r < rounds; r++) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    const cdp = await ctx.newCDPSession(page);
    await startCpuProfile(cdp, 100);
    await page.goto(driver.BASE + address + (address.includes('?') ? '&' : '?') + 'v=' + Date.now());
    await page.waitForFunction(() => !document.getElementById('t-enter')?.hidden || document.body.classList.contains('crossing'), null, {
      timeout: 120000,
    });
    const profile = await stopCpuProfile(cdp);
    console.log(
      'loadTimes',
      JSON.stringify(
        await page.evaluate(
          d => window[d].loadTimes.map(s => [String(s[0] ?? s.name ?? s.step).slice(0, 24), Math.round(s[1] ?? s.ms)]),
          driver.contract,
        ),
      ),
    );
    const summary = summarizeCpuProfile(profile, { style: 'file' });
    console.log('-- inside (ms, itself and what it calls)');
    for (const [k, ms] of summary.total.filter(([k, ms]) => pattern.test(k) && ms >= 8).slice(0, 90))
      console.log(String(Math.round(ms)).padStart(6), k);
    console.log('-- own time');
    for (const [k, ms] of summary.self.slice(0, 6)) console.log(String(Math.round(ms)).padStart(6), k);
    await ctx.close();
  }
  await browser.close();
}

/**
 * Parses CLI arguments for `runJumpProfile`: `<address> <script|arrive> [seconds=8] [stretches=3]`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ address: string, script: string, arrive: boolean, seconds: number, stretches: number }}
 */
function parseJumpArgs(argv = []) {
  const [address = '', script = '', seconds = 8, stretches = 3] = argv;
  return {
    address,
    script,
    arrive: script === 'arrive',
    seconds: +seconds || 8,
    stretches: +stretches || 3,
  };
}

/**
 * Clears the diagnostic log on `window[debug]` before a sudden state change is profiled.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 */
function clearLogInPage({ debug }) {
  window[debug].clearLog();
}

/**
 * Runs a caller-supplied expression inside the page (using indirect eval in global scope).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ script: string }} arg
 */
function evalScriptInPage({ script }) {
  (0, eval)(script);
}

/**
 * Reads the performance mark timestamp recorded when the title overlay became hidden (`arrive` mode).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ markName?: string }} [arg]
 * @returns {number}
 */
function readEnteredMarkInPage({ markName = 'jump:entered' } = {}) {
  return performance.getEntriesByName(markName)[0].startTime;
}

/**
 * Profiles busy CPU stretches after a sudden state change (running `script` in the page) or right after
 * entering the world (`script === 'arrive'`).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<address> <script|arrive> [seconds=8] [stretches=3]`).
 * @param {string} [options.titleElementId='title'] DOM element id whose `'gone'` class marks arrival.
 * @param {number} [options.settleMs=6000] Wait before invoking `script` in non-arrive mode.
 * @returns {Promise<Array<{ busyMs: number, atMs: number, incl: Array<[string, number]>, own: Array<[string, number]> }>>}
 */
async function runJumpProfile(driver, { argv = [], titleElementId = 'title', settleMs = 6000 } = {}) {
  const { address, script, arrive, seconds, stretches } = parseJumpArgs(argv);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 800 } });
  await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  const cdp = await ctx.newCDPSession(page);
  if (arrive) {
    await page.addInitScript(id => {
      document.addEventListener('DOMContentLoaded', () => {
        const title = document.getElementById(id);
        if (!title) return;
        const observer = new MutationObserver(() => {
          if (!title.classList.contains('gone')) return;
          performance.mark('jump:entered');
          observer.disconnect();
        });
        observer.observe(title, { attributes: true, attributeFilter: ['class'] });
      });
    }, titleElementId);
    await cdp.send('Performance.enable');
    await startCpuProfile(cdp, 200);
  }
  await driver.enter(page, driver.routeUrl(address));
  if (!arrive) {
    await page.waitForTimeout(settleMs);
    await page.evaluate(clearLogInPage, { debug });
    await startCpuProfile(cdp, 200);
    await page.evaluate(evalScriptInPage, { script });
  }
  await page.waitForTimeout(seconds * 1000);
  const profile = await stopCpuProfile(cdp);
  let offsetMs = 0;
  if (arrive) {
    const { metrics } = await cdp.send('Performance.getMetrics');
    const navigation = metrics.find(m => m.name === 'NavigationStart').value;
    const entered = await page.evaluate(readEnteredMarkInPage, { markName: 'jump:entered' });
    offsetMs = navigation * 1000 + entered - profile.startTime / 1000;
  }
  const found = findBusyStretches(profile, { offsetMs, limit: stretches });
  for (const s of found) {
    console.log(`== ${Math.round(s.busyMs)} ms busy, ${Math.round(s.atMs)} ms after the change`);
    console.log('-- inside (ms, itself and what it calls)');
    for (const [k, ms] of s.incl.slice(0, 22)) console.log(String(Math.round(ms)).padStart(6), k);
    console.log('-- own time');
    for (const [k, ms] of s.own.slice(0, 8)) console.log(String(Math.round(ms)).padStart(6), k);
  }
  await driver.closeBrowser(browser);
  return found;
}

module.exports = {
  clearLogInPage,
  evalScriptInPage,
  findBusyStretches,
  formatCallFrame,
  parseJumpArgs,
  readEnteredMarkInPage,
  runInclusiveProfile,
  runJumpProfile,
  runStartupProfile,
  startCpuProfile,
  stopCpuProfile,
  summarizeCpuProfile,
};
