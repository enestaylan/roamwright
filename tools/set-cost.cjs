// Generic streamed-set frame-hold audit built on a Roamwright page driver: raises each declared lazy set
// on a land in turn while the visitor stands still, measures the longest animation frame held during each build,
// and fails if any set exceeds the frame-hold limit (ms).
//
//   const { runSetCost } = require('roamwright/tools/set-cost.cjs');
//   const ok = await runSetCost(driver, { defaultAddress: 'location/harbour', argv: process.argv.slice(2) });
'use strict';

/**
 * Parses CLI arguments `[address] [id,id,...] [--spaces=id,id,...] [--order=declared|reverse|<seed>]` for `runSetCost`.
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
  };
}

/**
 * Sorts measured set timings, identifies sets exceeding `limitMs`, and formats report lines.
 *
 * @param {Array<{ id: string, ms: number, took: number, stood: boolean }>} rows
 * @param {object} [options]
 * @param {string} [options.address=''] Land address label.
 * @param {number} [options.limitMs=40] Longest acceptable frame in milliseconds.
 * @returns {{ sorted: Array<{ id: string, ms: number, took: number, stood: boolean }>, held: Array<object>, lines: string[], failed: boolean }}
 */
function formatSetCostReport(rows, { address = '', limitMs = 40 } = {}) {
  const sorted = [...rows].sort((a, b) => b.ms - a.ms);
  const lines = sorted.map(
    r =>
      `${String(r.ms).padStart(5)} ms longest frame, raised in ${String(r.took).padStart(5)} ms  ${r.id}${r.stood ? '' : '  (not fetched)'}${r.ms > limitMs ? '  HELD' : ''}`,
  );
  const held = sorted.filter(r => r.ms > limitMs);
  lines.push(`${sorted.length} sets raised on ${address}: ${held.length} held a frame over ${limitMs} ms`);
  if (held.length) {
    lines.push(`FAILED: ${held.map(r => r.id).join(', ')} held a frame: give the builder breaths between its parts`);
  }
  return { sorted, held, lines, failed: held.length > 0 };
}

/**
 * Raises every declared lazy set on `address` (or the subset in `only`, in its order) and reports frame-hold times. With `--spaces`, it also times each standalone space's first build and its leave-and-rebuild.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] CLI arguments (`[address] [id,id,...] [--spaces=id,id,...] [--order=...]`).
 * @param {string} [options.defaultAddress=''] Default route address.
 * @param {number} [options.limitMs=40] Frame-hold failure limit in milliseconds.
 * @param {number} [options.settleMs=6000] Wait after entry so nearby sets finish before measuring.
 * @param {number} [options.pauseMs=600] Cooldown between consecutive set builds.
 * @param {string} [options.closeCardSelector='#card-x'] Optional arrival card close button id/selector.
 * @returns {Promise<boolean>} True when no set exceeded `limitMs`.
 */
async function runSetCost(
  driver,
  { argv = [], defaultAddress = '', limitMs = 40, settleMs = 6000, pauseMs = 600, closeCardSelector = '#card-x' } = {},
) {
  const { chromium, shell, BASE, GPU, contract: debug, enter, applyStorage, routeUrl } = driver;
  const { address, only, spaces, order } = parseSetCostArgs(argv, defaultAddress);
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
    await applyStorage(ctx, { quality: 'high', muted: '1' });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    await enter(page, routeUrl(address, { base: BASE }), { waitUntil: 'load', direct: true });
    await page.waitForTimeout(settleMs);
    const rows = await page.evaluate(
      async ({ d, filter, spaceIds, pause, closeSel, order }) => {
        const g = window[d];
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const frame = () => new Promise(requestAnimationFrame);
        const out = [];
        const measure = async (id, raise, suffix = '') => {
          await wait(pause);
          let last = await frame();
          let longest = 0;
          let going = true;
          const began = performance.now();
          const raised = raise().then(ok => ((going = false), ok));
          while (going) {
            const t = await frame();
            longest = Math.max(longest, t - last);
            last = t;
          }
          const stood = await raised;
          out.push({ id: id + suffix, ms: Math.round(longest), took: Math.round(performance.now() - began), stood });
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
            if (g.sets.declared().some(s => s.id === id)) await measure(id, () => g.sets.raise(id));
          }
        else if (!spaceIds.length)
          for (;;) {
            // the declared sets not yet raised; a set may declare others as the land fills in, so asked afresh each turn
            const left = g.sets.declared().filter(s => !out.some(r => r.id === s.id));
            if (!left.length) break;
            const next =
              order === 'declared' ? left[0] : order === 'reverse' ? left[left.length - 1] : left[Math.floor(random() * left.length)];
            await measure(next.id, () => g.sets.raise(next.id));
          }
        for (const id of spaceIds) {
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
      { d: debug, filter: only, spaceIds: spaces, pause: pauseMs, closeSel: closeCardSelector, order },
    );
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
