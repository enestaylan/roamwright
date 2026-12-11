// Generic streamed-set frame-hold audit built on a Roamwright page driver: raises each declared lazy set
// on a land in turn while the visitor stands still, measures the longest animation frame held during each build,
// and fails if any set exceeds the frame-hold limit (ms), throws (a page error while it rose: the run stops there, naming it),
// or does not stand within its deadline (it is recorded as timed out and the next set is raised).
//
//   const { runSetCost } = require('roamwright/tools/set-cost.cjs');
//   const ok = await runSetCost(driver, { defaultAddress: 'location/harbour', argv: process.argv.slice(2) });
'use strict';

/**
 * Parses CLI arguments `[address] [id,id,...] [--spaces=id,id,...] [--order=declared|reverse|<seed>] [--trace=<file>]`
 * for `runSetCost`.
 * Listed ids are raised in the order listed; otherwise `--order` picks the order of the declared sets: as declared, the
 * last first, or shuffled by a numeric seed (a set that holds only when raised after another shows in another order).
 *
 * @param {string[]} argv Raw CLI arguments (excluding `node` and script path).
 * @param {string} [defaultAddress=''] Fallback address when none is passed.
 * @returns {{ address: string, only: string[], spaces: string[], order: string }}
 */
function parseSetCostArgs(argv, defaultAddress = '') {
  const flag = name => argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
  const [address = defaultAddress, onlyRaw = ''] = argv.filter(arg => !arg.startsWith('--'));
  const spaceRaw = flag('spaces');
  return {
    address,
    only: onlyRaw ? onlyRaw.split(',').filter(Boolean) : [],
    spaces: spaceRaw ? spaceRaw.split(',').filter(Boolean) : [],
    order: flag('order') || 'declared',
    trace: flag('trace'),
  };
}

/**
 * Sorts measured set timings, identifies sets exceeding `limitMs`, sets that timed out and sets that threw, and formats
 * report lines. A set that held a frame ends its line with `HELD`; one that timed out with `TIMED OUT`; one that threw
 * with `THREW` and the error. Any of the three fails the report with a `FAILED:` line: a throw's reads `PAGE ERROR`, a time-out's
 * `did not answer`, so that a caller watching for either ends at once.
 *
 * @param {Array<{ id: string, ms: number, took: number, stood: boolean, timedOut?: boolean, error?: string }>} rows
 * @param {object} [options]
 * @param {string} [options.address=''] Land address label.
 * @param {number} [options.limitMs=40] Longest acceptable frame in milliseconds.
 * @returns {{ sorted: Array<object>, held: Array<object>, timedOut: Array<object>, threw: Array<object>, lines: string[], failed: boolean }}
 */
function formatSetCostReport(rows, { address = '', limitMs = 40 } = {}) {
  const sorted = [...rows].sort((a, b) => b.ms - a.ms);
  const lines = sorted.map(r => {
    const why = r.error ? '  THREW ' + r.error : r.timedOut ? '  TIMED OUT' : r.stood ? '' : '  (not fetched)';
    return `${String(r.ms).padStart(5)} ms longest frame, raised in ${String(r.took).padStart(5)} ms  ${r.id}${why}${r.ms > limitMs ? '  HELD' : ''}`;
  });
  const held = sorted.filter(r => r.ms > limitMs),
    timedOut = sorted.filter(r => r.timedOut && !r.error),
    threw = sorted.filter(r => r.error);
  lines.push(`${sorted.length} sets raised on ${address}: ${held.length} held a frame over ${limitMs} ms`);
  for (const r of threw) lines.push(`FAILED: PAGE ERROR as ${r.id} was raised: ${r.error}`);
  if (timedOut.length) lines.push(`FAILED: ${timedOut.map(r => r.id).join(', ')} did not answer before the deadline (timed out)`);
  if (held.length) {
    lines.push(`FAILED: ${held.map(r => r.id).join(', ')} held a frame: give the builder breaths between its parts`);
  }
  return { sorted, held, timedOut, threw, lines, failed: held.length + timedOut.length + threw.length > 0 };
}

/**
 * Raises every declared lazy set on `address` (or the subset in `only`, in its order) and reports frame-hold times. With `--spaces`, it also times each standalone space's first build and its leave-and-rebuild.
 * A raise that has not settled within `timeoutMs` is recorded as timed out and the next set is raised; a page error (an
 * uncaught error or rejection) while a set rises is recorded against that set and ends the run there, so that a builder
 * that throws inside a frame or a timer, and never settles its promise, fails in seconds and is named.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] CLI arguments (`[address] [id,id,...] [--spaces=id,id,...] [--order=...] [--trace=<file>]`).
 * @param {string} [options.defaultAddress=''] Default route address.
 * @param {number} [options.limitMs=40] Frame-hold failure limit in milliseconds.
 * @param {number} [options.settleMs=6000] Wait after entry so nearby sets finish before measuring.
 * @param {number} [options.pauseMs=600] Cooldown between consecutive set builds.
 * @param {string} [options.closeCardSelector='#card-x'] Optional arrival card close button id/selector.
 * @param {number} [options.timeoutMs=60000] How long a set's raise may take before it is recorded as timed out.
 * @returns {Promise<boolean>} True when no set exceeded `limitMs`, timed out or threw.
 */
async function runSetCost(
  driver,
  { argv = [], defaultAddress = '', limitMs = 40, settleMs = 6000, pauseMs = 600, closeCardSelector = '#card-x', timeoutMs = 60000 } = {},
) {
  const { chromium, shell, BASE, GPU, contract: debug, enter, applyStorage, routeUrl } = driver;
  const { address, only, spaces, order, trace } = parseSetCostArgs(argv, defaultAddress);
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
    await applyStorage(ctx, { quality: 'high', muted: '1' });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    await enter(page, routeUrl(address, { base: BASE }), { waitUntil: 'load', direct: true });
    await page.waitForTimeout(settleMs);
    // a Chromium trace of the raises alone (after the settle), with JS samples, so a held frame can be read in DevTools'
    // Performance panel or chrome://tracing: which call, shader compile or upload took it
    if (trace)
      await browser.startTracing(page, {
        path: trace,
        screenshots: false,
        categories: [
          'devtools.timeline',
          'disabled-by-default-devtools.timeline',
          'disabled-by-default-devtools.timeline.frame',
          'disabled-by-default-v8.cpu_profiler',
          'v8.execute',
          'blink',
          'gpu',
          'toplevel',
        ],
      });
    const rows = await page.evaluate(
      async ({ d, filter, spaceIds, pause, closeSel, deadline, order }) => {
        const g = window[d];
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const frame = () => new Promise(requestAnimationFrame);
        const out = [];
        let threw = false;
        // Raises one set and records its longest frame. It stops waiting when the raise settles, when a page error is
        // thrown (a builder failing in a frame or a timer never settles its promise), or at the deadline.
        const measure = async (id, raise, suffix = '') => {
          await wait(pause);
          let last = await frame();
          let longest = 0;
          let going = true;
          let error = null;
          const onError = e => {
            const reason = e.error ?? e.reason ?? e.message;
            error ??= String(reason?.message ?? reason ?? 'an error').slice(0, 200);
          };
          addEventListener('error', onError);
          addEventListener('unhandledrejection', onError);
          const began = performance.now();
          let stood = false;
          const raised = Promise.resolve()
            .then(raise)
            .then(
              ok => (stood = !!ok),
              e => onError({ error: e }),
            )
            .finally(() => (going = false));
          try {
            while (going && !error && performance.now() - began < deadline) {
              const t = await frame();
              longest = Math.max(longest, t - last);
              last = t;
            }
            if (!going) await raised;
          } finally {
            removeEventListener('error', onError);
            removeEventListener('unhandledrejection', onError);
          }
          const row = { id: id + suffix, ms: Math.round(longest), took: Math.round(performance.now() - began), stood };
          if (error) {
            row.error = error;
            threw = true;
          } else if (going) row.timedOut = true;
          out.push(row);
        };
        g.holdQuality(true);
        document.querySelector(closeSel)?.click();
        // a seeded stream for a shuffled order (mulberry32), so an order that held can be raised again
        let seed = Number(order) >>> 0;
        const random = () => {
          seed = (seed + 0x6d2b79f5) >>> 0;
          let t = seed;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        if (filter.length)
          for (const id of filter) {
            if (threw) break;
            if (g.sets.declared().some(s => s.id === id)) await measure(id, () => g.sets.raise(id));
          }
        else if (!spaceIds.length)
          while (!threw) {
            // the declared sets not yet raised; a set may declare others as the land fills in, so asked afresh each turn
            const left = g.sets.declared().filter(s => !out.some(r => r.id === s.id));
            if (!left.length) break;
            const next =
              order === 'declared' ? left[0] : order === 'reverse' ? left[left.length - 1] : left[Math.floor(random() * left.length)];
            await measure(next.id, () => g.sets.raise(next.id));
          }
        for (const id of threw ? [] : spaceIds) {
          if (typeof g.enterVision !== 'function' || typeof g.leaveVision !== 'function')
            throw new Error('this page has no standalone-space journey');
          await measure(id, () => g.enterVision(id).then(() => g.space.id === id));
          g.leaveVision();
          for (let i = 0; i < 3600 && !g.space.flyable; i++) await wait(50);
          await measure(id, () => g.enterVision(id).then(() => g.space.id === id), ' (rebuild)');
          g.leaveVision();
          for (let i = 0; i < 3600 && !g.space.flyable; i++) await wait(50);
        }
        return out;
      },
      { d: debug, filter: only, spaceIds: spaces, pause: pauseMs, closeSel: closeCardSelector, deadline: timeoutMs, order },
    );
    if (trace) {
      await browser.stopTracing();
      console.log(`trace written to ${trace}`);
    }
    if (order !== 'declared' && !only.length)
      console.log(
        `raised in ${order === 'reverse' ? 'reverse' : 'shuffled (seed ' + order + ')'} order: ${rows.map(r => r.id).join(', ')}`,
      );
    const report = formatSetCostReport(rows, { address, limitMs });
    for (const line of report.lines) console.log(line);
    return !report.failed;
  } finally {
    await browser.close();
  }
}

module.exports = { parseSetCostArgs, formatSetCostReport, runSetCost };
