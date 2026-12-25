// Fixed-view speed guard runner and YAML baseline comparison.
// Measures frame time in fixed views, land load time, and post-arrival memory across deep-link addresses, writes
// guard.yaml, and checks each view against a minimum FPS floor and a kept YAML baseline.
'use strict';
const fs = require('fs'),
  path = require('path');
const { parseYaml, stringifyYaml } = require('./yaml.cjs');

const DEFAULT_KINDS = [
  ['frame', 'ms', 0.4],
  ['load', 'ms', 80],
  ['heap', 'MB', 2],
  ['backing', 'MB', 4],
  ['calls', '', 0],
  ['tris', '', 0],
];

const least = (a, b) => (a === undefined || b < a ? b : a);

/**
 * Runs the fixed-view speed guard over a world's deep-link addresses and `perfTest()` suite, writing `guard.yaml`
 * into `driver.OUT`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {Array<{ name: string, memory?: boolean, view?: boolean }>} options.addresses
 * @param {string} [options.commit='']
 * @param {number} [options.rounds=3]
 * @param {number} [options.settleMs=6000]
 * @param {string} [options.perfTestAddress] Address opened for `window[debug].perfTest()` (defaults to first address).
 * @param {string} [options.routePrefix='location/']
 * @param {{ width: number, height: number }} [options.viewport]
 * @param {number} [options.dsf=2]
 */
async function runSpeedGuard(
  driver,
  {
    addresses,
    commit = '',
    rounds = 3,
    settleMs = 6000,
    perfTestAddress,
    routePrefix = 'location/',
    viewport = { width: 1728, height: 1117 },
    dsf = 2,
  },
) {
  driver.longRun(7200);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const open = async address => {
    const context = await browser.newContext({ viewport, deviceScaleFactor: dsf });
    await driver.applyStorage(context, { quality: 'high', 'quality-fit': 'high', muted: '1' });
    const page = await context.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    await driver.enter(page, driver.routeUrl(address ? routePrefix + address : ''), { titledMs: 180000 });
    return { context, page };
  };

  const record = {
    when: new Date().toISOString(),
    commit,
    rounds: +rounds,
    gpu: '',
    quality: '',
    frame: {},
    calls: {},
    tris: {},
    load: {},
    loadSteps: {},
    heap: {},
    backing: {},
  };

  for (let r = 0; r < +rounds; r++) {
    for (const a of addresses) {
      const { context, page } = await open(a.name);
      await page.waitForTimeout(1500);
      const { ready, steps } = await page.evaluate(d => {
        const lt = window[d].loadTimes;
        return { ready: Math.round(lt.ready), steps: Object.fromEntries(lt) };
      }, driver.contract);
      if (record.load[a.name] === undefined || ready < record.load[a.name]) {
        record.load[a.name] = ready;
        record.loadSteps[a.name] = steps;
      }
      if (r === +rounds - 1) {
        if (a.memory) {
          await page.waitForTimeout(settleMs - 1500);
          const cdp = await context.newCDPSession(page);
          await cdp.send('HeapProfiler.collectGarbage');
          const heap = await cdp.send('Runtime.getHeapUsage');
          record.heap[a.name] = +(heap.usedSize / 1048576).toFixed(1);
          record.backing[a.name] = +((heap.backingStorageSize || 0) / 1048576).toFixed(1);
        }
        if (a.view) {
          const row = await page.evaluate(async d => {
            const app = window[d];
            app.holdQuality(true);
            app.env.flow = false;
            app.env.time = 0.5;
            for (let i = 0; i < 25; i++) {
              await app.bench(3);
              await new Promise(done => setTimeout(done, 90));
            }
            let best = null;
            for (let i = 0; i < 5; i++) {
              const b = await app.bench(30);
              if (!best || b.ms < best.ms) best = b;
            }
            return best;
          }, driver.contract);
          const view = a.name + ', arriving, noon';
          record.frame[view] = row.ms;
          record.calls[view] = row.calls;
          record.tris[view] = row.tris;
        }
      }
      console.log('load', a.name.padEnd(12), 'round', r + 1, Math.round(ready), 'ms');
      await context.close();
    }
  }

  const suiteAddress = perfTestAddress ?? addresses[0]?.name ?? '';
  for (let r = 0; r < Math.min(2, +rounds); r++) {
    const { context, page } = await open(suiteAddress);
    await page.waitForTimeout(2500);
    const got = await page.evaluate(async d => {
      const app = window[d],
        gl = app.renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info');
      const rows = await app.perfTest();
      return {
        gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '',
        quality: app.state.quality,
        size: rows.size,
        rows: rows.map(x => ({ ...x })),
      };
    }, driver.contract);
    record.gpu = got.gpu;
    record.quality = got.quality;
    for (const row of got.rows) {
      record.frame[row.view] = least(record.frame[row.view], row.ms);
      record.calls[row.view] = row.calls;
      record.tris[row.view] = row.tris;
    }
    console.log('perfTest round', r + 1, got.rows.map(x => x.ms).join(' '));
    await context.close();
  }

  fs.mkdirSync(driver.OUT, { recursive: true });
  fs.writeFileSync(path.join(driver.OUT, 'guard.yaml'), stringifyYaml(record));
  console.log(
    'guard: measured',
    Object.keys(record.frame).length,
    'views,',
    Object.keys(record.load).length,
    'loads,',
    Object.keys(record.heap).length,
    'heaps at',
    record.quality,
    'on',
    record.gpu,
  );
  await driver.closeBrowser(browser);
  return record;
}

/**
 * Compares a measured speed-guard YAML against a kept baseline (or writes a new baseline when `mode === 'keep'`).
 *
 * @param {object} options
 * @param {string} options.measuredPath
 * @param {string} options.baselinePath
 * @param {string} [options.mode=''] `''` or `'keep'`.
 * @param {number} [options.fpsFloor=55]
 * @param {number} [options.tolerance=0.1]
 * @param {Array<[string, string, number]>} [options.kinds=DEFAULT_KINDS]
 * @param {string} [options.updateCmd='guard.sh keep']
 * @returns {{ exitCode: number, slow: number, worse: number, better: number, lines: string[] }}
 */
function compareSpeedGuardFiles({
  measuredPath,
  baselinePath,
  mode = '',
  fpsFloor = 55,
  tolerance = 0.1,
  kinds = DEFAULT_KINDS,
  updateCmd = 'guard.sh keep',
}) {
  const now = parseYaml(fs.readFileSync(measuredPath, 'utf8'));
  const aim = 1000 / fpsFloor;
  const lines = [];
  const slow = Object.entries(now.frame || {}).filter(([, ms]) => ms > aim);
  for (const [name, ms] of slow) {
    lines.push(`SLOW   frame ${String(ms).padStart(9)} ms, over the ${aim.toFixed(1)} ms of ${fpsFloor} frames a second  ${name}`);
  }
  if (slow.length) {
    lines.push(
      `guard: ${slow.length} of ${Object.keys(now.frame).length} views are under ${fpsFloor} frames a second: mend them first${mode === 'keep' ? '; no baseline is kept from a page this slow' : ''}`,
    );
    return { exitCode: 1, slow: slow.length, worse: 0, better: 0, lines };
  }
  if (mode === 'keep' || !fs.existsSync(baselinePath)) {
    fs.writeFileSync(baselinePath, `# Speed-guard baseline (updated via \`${updateCmd}\`)\n` + stringifyYaml(now));
    lines.push(
      `guard: baseline kept (${now.commit || 'no commit named'}, ${now.when}): ${Object.keys(now.frame).length} views, ${Object.keys(now.load).length} loads, ${Object.keys(now.heap).length} heaps`,
    );
    return { exitCode: 0, slow: 0, worse: 0, better: 0, lines };
  }

  const base = parseYaml(fs.readFileSync(baselinePath, 'utf8'));
  let worse = 0,
    better = 0;
  const diffLines = [];
  for (const [kind, unit, slack] of kinds) {
    for (const name of Object.keys(base[kind] || {})) {
      const was = base[kind][name],
        is = now[kind]?.[name];
      if (is === undefined) {
        diffLines.push(`MISSING ${kind} ${name}: not measured this time`);
        worse++;
        continue;
      }
      const change = was ? (is - was) / was : 0,
        verdict = is > was * (1 + tolerance) + slack ? 'WORSE ' : is < was * (1 - tolerance) - slack ? 'better' : '      ';
      if (verdict === 'WORSE ') worse++;
      if (verdict === 'better') better++;
      diffLines.push(
        `${verdict} ${kind.padEnd(7)} ${String(was).padStart(9)} -> ${String(is).padStart(9)} ${unit.padEnd(2)} ${(change >= 0 ? '+' : '') + (change * 100).toFixed(1).padStart(5)} %  ${name}`,
      );
      if (kind === 'load' && verdict === 'WORSE ' && now.loadSteps?.[name]) {
        const before = base.loadSteps?.[name],
          after = now.loadSteps[name];
        for (const step of new Set([...Object.keys(after), ...Object.keys(before || {})])) {
          diffLines.push(`         ${step}: ${before?.[step] ?? '—'} -> ${after[step] ?? '—'} ms`);
        }
      }
    }
  }
  // A place measured that the baseline does not hold yet (a land or city added since it was kept) has no history of its own:
  // it is held to its peers instead, no worse than the worst kept value of its kind, so a new place starts at the bar the
  // others reached rather than going unjudged until the next `keep`.
  let added = 0;
  for (const [kind, unit, slack] of kinds) {
    const kept = Object.values(base[kind] || {}).filter(Number.isFinite);
    if (!kept.length) continue;
    const bar = Math.max(...kept);
    for (const [name, is] of Object.entries(now[kind] || {})) {
      if (name in (base[kind] || {}) || !Number.isFinite(is)) continue;
      added++;
      const verdict = is > bar * (1 + tolerance) + slack ? 'WORSE ' : 'new   ';
      if (verdict === 'WORSE ') worse++;
      diffLines.push(
        `${verdict} ${kind.padEnd(7)} ${String(is).padStart(9)} ${unit.padEnd(2)} against the worst kept ${bar} (no baseline yet)  ${name}`,
      );
    }
  }
  lines.push(`guard: ${now.commit || 'this build'} (${now.when}) against the baseline of ${base.commit || '?'} (${base.when})`);
  lines.push(...diffLines);
  if (worse) {
    lines.push(
      `guard: ${worse} worse by more than a tenth: find what cost it, or keep a new baseline if it was meant (${updateCmd}) and say so`,
    );
    return { exitCode: 1, slow: 0, worse, better, added, lines };
  }
  lines.push(
    `guard: nothing worse by more than a tenth${better ? `; ${better} better by more than a tenth: keep a new baseline (${updateCmd})` : ''}${added ? `; ${added} new, within the worst kept: keep a new baseline to hold them to their own (${updateCmd})` : ''}`,
  );
  return { exitCode: 0, slow: 0, worse, better, added, lines };
}

module.exports = {
  DEFAULT_KINDS,
  compareSpeedGuardFiles,
  runSpeedGuard,
};
