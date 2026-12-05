// Native 3840x2160 GPU-fenced scene benchmark and per-part cost breakdown runner.
// Unifies scene frame-time benchmarking (`includeCosts: false`) and part-by-part hiding cost analysis
// (`includeCosts: true`, via `window[debug].stageTimes()` and `window[debug].partTimes()`).
'use strict';
const { routeForScene, seekSceneInPage, startSceneInPage } = require('./scene-run.cjs');
const { startCpuProfile, stopCpuProfile, summarizeCpuProfile } = require('./cpu-profile.cjs');

/**
 * Parses CLI arguments for `runSceneBench` in either multi-scene `<id>:<t1,t2>` mode or legacy
 * `<route> <id> <t> [quality] [rounds]` mode.
 *
 * @param {string[]} argv Raw CLI arguments.
 * @returns {{ multiMode: boolean, quality: string, rounds: number, specs: Array<{ id: string, beats: number[] }>,
 *   legacy: { route: string, id: string, at: number } | null }}
 */
function parseSceneBenchArgs(argv) {
  const multiMode = argv.some(a => a.includes(':'));
  const quality = multiMode ? 'high' : argv[3] || 'high';
  const rounds = multiMode ? 5 : +(argv[4] || '6');
  if (!multiMode) {
    const [route = '', id = '', at = '0'] = argv;
    return { multiMode: false, quality, rounds, specs: [], legacy: { route, id, at: +at } };
  }
  const specs = argv.map(spec => {
    const [id, timesStr = ''] = spec.split(':');
    const beats = timesStr
      .split(',')
      .map(Number)
      .filter(n => Number.isFinite(n))
      .sort((a, b) => a - b);
    return { id, beats };
  });
  return { multiMode: true, quality, rounds, specs, legacy: null };
}

/**
 * Runs GPU-fenced 4K benchmarks at held scene beats, optionally printing stage timings, camera pose,
 * and top part-hiding cost savings from `window[debug].partTimes()`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv Raw CLI arguments.
 * @param {Function} [options.routeFor] Maps `{ id, space, group }` to a starting route string.
 * @param {boolean} [options.includeCosts=false] When true, prints `stageTimes()`, camera pose, and `partTimes()` breakdown.
 * @param {number} [options.width=1920] Logical viewport width (scaled by `deviceScaleFactor`).
 * @param {number} [options.height=1080] Logical viewport height.
 * @param {number} [options.deviceScaleFactor=2] Pixel ratio (1920x1080 @ 2 = 3840x2160).
 */
async function runSceneBench(
  driver,
  { argv = [], routeFor, includeCosts = false, width = 1920, height = 1080, deviceScaleFactor = 2 } = {},
) {
  const parsed = parseSceneBenchArgs(argv);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor });
  await driver.applyStorage(ctx, { quality: parsed.quality, muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));

  let currentRoute = null;
  async function openRoute(route) {
    await driver.enter(page, driver.routeUrl(route), { titledMs: 180000 });
    await page.waitForTimeout(2000);
    await page.evaluate(
      ([d, w, h, dpr]) => {
        window[d].holdQuality(true);
        window[d].holdSize(w, h, dpr);
      },
      [driver.contract, width, height, deviceScaleFactor],
    );
    currentRoute = route;
  }

  if (!parsed.multiMode) {
    const { route, id, at } = parsed.legacy;
    await openRoute(route);
    await page.evaluate(startSceneInPage, { debug: driver.contract, id });
    await page.waitForFunction(
      ([d, s]) => window[d].director.ev && window[d].director.ready && window[d].director.t >= s,
      [driver.contract, at],
      { timeout: 180000 },
    );
    await page.evaluate(d => (window[d].director.paused = true), driver.contract);
    for (let i = 0; i < 3; i++) await page.evaluate(d => window[d].bench(10), driver.contract);
    const runs = [];
    for (let i = 0; i < parsed.rounds; i++) runs.push(await page.evaluate(d => window[d].bench(20), driver.contract));
    for (const r of runs) console.log('round', JSON.stringify(r));
    const best = runs.reduce((a, b) => (b.ms < a.ms ? b : a));
    console.log('least ms', JSON.stringify(best), 'quality', await page.evaluate(d => window[d].state.quality, driver.contract));
  } else {
    await openRoute('');
    const catalog = await page.evaluate(
      d => Object.fromEntries(window[d].scenes.map(e => [e.id, { id: e.id, space: e.space, group: e.group }])),
      driver.contract,
    );
    const readyTimeout = includeCosts ? 240000 : 120000;
    for (const { id, beats } of parsed.specs) {
      const meta = catalog[id];
      if (!meta) throw new Error('Unknown scene ' + id);
      const route = routeForScene(meta, routeFor);
      if (route !== currentRoute) await openRoute(route);
      await page.evaluate(startSceneInPage, { debug: driver.contract, id });
      await page.waitForFunction(d => window[d].director.ev && window[d].director.ready, driver.contract, { timeout: readyTimeout });

      for (const at of beats) {
        await page.evaluate(seekSceneInPage, {
          debug: driver.contract,
          targetSeconds: at,
          settleSeconds: 1.2,
          resetPerfLast: true,
          unpause: true,
        });
        await page.waitForFunction(([d, s]) => !window[d].director.ev || window[d].director.t >= s, [driver.contract, at], {
          timeout: 180000,
        });
        await page.evaluate(d => (window[d].director.paused = true), driver.contract);
        for (let i = 0; i < 3; i++) await page.evaluate(d => window[d].bench(10), driver.contract);
        const runs = [];
        for (let i = 0; i < parsed.rounds; i++) runs.push(await page.evaluate(d => window[d].bench(20), driver.contract));
        const best = runs.reduce((a, b) => (b.ms < a.ms ? b : a));
        console.log(`${id}@${at}s`, JSON.stringify(best));
        if (includeCosts) {
          console.log('   stages', JSON.stringify(await page.evaluate(d => window[d].stageTimes(), driver.contract)));
          console.log(
            '   camera',
            JSON.stringify(
              await page.evaluate(
                d => [window[d].camera.position.toArray().map(v => +v.toFixed(1)), window[d].camera.fov],
                driver.contract,
              ),
            ),
          );
          const costs = await page.evaluate(d => window[d].partTimes(), driver.contract);
          for (const p of costs.parts) {
            console.log(`   saves ${p.gain} ms: ${p.name} (x${p.objects}, ${p.meshes} meshes, ${p.triangles}k tris)`);
          }
          for (const m of costs.members.slice(0, 10)) {
            console.log(`   saves ${m.gain} ms: ${m.of} -> ${m.what} (${m.meshes} meshes, ${m.triangles}k tris)`);
          }
        }
        await page.evaluate(d => (window[d].director.paused = false), driver.contract);
      }

      await page.evaluate(d => window[d].endScene(), driver.contract);
      await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, driver.contract, { timeout: 60000 });
      await page.waitForTimeout(300);
    }
  }

  await driver.closeBrowser(browser, 8000);
}

/**
 * Plays a scene to a moment, benches it and says where the script's time goes, function by function (a development build
 * names them): the least-CPU of four 20-frame benches, then a 120-frame CPU profile's 22 costliest functions per frame.
 *
 * @param {object} driver A page driver (page-driver.cjs).
 * @param {object} options
 * @param {string} options.id The scene's id in the generic page contract's `scenes` catalog.
 * @param {number} [options.at=20] Seconds into the scene to measure at.
 * @param {string} [options.quality='high'] The quality preset.
 */
async function runSceneCpu(driver, { id, at = 20, quality = 'high' }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1728, height: 1117 }, deviceScaleFactor: 2 });
  await driver.applyStorage(ctx, { quality });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  await driver.enter(page, driver.routeUrl(''));
  await page.waitForTimeout(3000);
  await page.evaluate(d => window[d].holdQuality(true), driver.contract);
  await page.evaluate(startSceneInPage, { debug: driver.contract, id });
  await page.waitForFunction(([d, s]) => window[d].director.ev && window[d].director.t >= s, [driver.contract, +at], { timeout: 180000 });
  for (let i = 0; i < 3; i++) await page.evaluate(d => window[d].bench(10), driver.contract);
  const runs = [];
  for (let i = 0; i < 4; i++) runs.push(await page.evaluate(d => window[d].bench(20), driver.contract));
  const best = runs.reduce((a, b) => (b.cpu < a.cpu ? b : a));
  console.log('bench', JSON.stringify(best), 'quality', await page.evaluate(d => window[d].state.quality, driver.contract));
  const cdp = await ctx.newCDPSession(page);
  await startCpuProfile(cdp, 100);
  for (let i = 0; i < 6; i++) await page.evaluate(d => window[d].bench(20), driver.contract);
  const profile = await stopCpuProfile(cdp);
  const summary = summarizeCpuProfile(profile, { excludeIdle: true, style: 'zero' });
  console.log('profiled ms', summary.totalMs.toFixed(0), '(120 frames)');
  for (const [k, v] of summary.self.slice(0, 22)) console.log((v / 120).toFixed(3).padStart(7), 'ms/frame', k);
  await driver.closeBrowser(browser, 8000);
}

module.exports = { parseSceneBenchArgs, runSceneBench, runSceneCpu };
