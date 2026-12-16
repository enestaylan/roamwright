// Full-catalog scene visibility audit runner built on a Roamwright page driver.
// Plays scenes across lands, measures cast visibility, frustum submission, triangle count, and pixel
// delta at each beat (scene-audit-beat.cjs), recovers crashed/hung pages, and writes labelled contact
// sheets and atomic audit.json reports (scene-audit-sheet.cjs).
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const {
  HIDDEN_FRAMES,
  LENS_CYCLE,
  PAGE_ERROR,
  PIXEL_DELTA,
  beatTimes,
  beginBeatInPage,
  describeError,
  endBeatInPage,
  flagsOfBeat,
  flagsOfScene,
  parseAuditArgs,
  stillName,
} = require('./scene-audit-beat.cjs');
const { failedAuditResult, formatAuditRow, printAuditSummary, saveAuditReport, writeAuditSheets } = require('./scene-audit-sheet.cjs');
const { deterministicSample, readLastSample, writeLastSample } = require('./scene-audit-sample.cjs');
const {
  fadeLiftedInPage,
  readProblemsInPage,
  readyPageForSceneInPage,
  releaseLoopInPage,
  seekSceneInPage,
  startSceneInPage,
} = require('./scene-run.cjs');

const VIEWPORT = { width: 1280, height: 720 };
const SCENE_TIMEOUT_MS = 150000;
const LOAD_TIMEOUT_MS = 180000;
const PREPARE_TIMEOUT_MS = 120000;
const SEEK_TIMEOUT_MS = 120000;
const BEAT_TIMEOUT_MS = 60000;
const END_TIMEOUT_MS = 30000;
const ANSWER_TIMEOUT_MS = 8000;
const CALL_TIMEOUT_MS = 45000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Error thrown inside an aborted scene run after its deadline expired. */
class Stopped extends Error {}

/** Error thrown when an awaited operation exceeds its timeout limit. */
class TimedOut extends Error {
  constructor(what, ms) {
    super(`timeout: ${what} after ${Math.round(ms / 1000)} s`);
  }
}

/**
 * Races `work` against a timer of `ms` milliseconds, rejecting with `TimedOut` if it does not settle.
 *
 * @param {number} ms Timeout duration in milliseconds.
 * @param {string} what Human-readable description of the awaited operation.
 * @param {Promise<T>} work
 * @returns {Promise<T>}
 * @template T
 */
async function within(ms, what, work) {
  let timer;
  try {
    return await Promise.race([work, new Promise((_, reject) => (timer = setTimeout(() => reject(new TimedOut(what, ms)), ms)))]);
  } finally {
    clearTimeout(timer);
  }
}

const processAlive = pid => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/**
 * Lists PIDs of any other running `chrome-headless-shell` processes on this machine.
 *
 * @returns {string[]}
 */
function otherHeadlessChrome() {
  try {
    return execFileSync('pgrep', ['-x', 'chrome-headless-shell']).toString().split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Runs the full scene visibility audit against a world's built page.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`--lands=`, `--only=`, `--beats=`, `--rows=`, `--list`).
 * @param {string[]} options.landOrder Ordered list of canonical land ids.
 * @param {Record<string, string>} options.landRoutes Map from land id to starting route address.
 * @param {Record<string, string>} [options.landAliases={}] Optional CLI aliases for land ids.
 * @param {Function} options.landOf Maps a scene catalog entry to its canonical land id.
 * @param {string} [options.quality='high']
 * @param {{ width: number, height: number }} [options.viewport]
 * @returns {Promise<number>} Process exit code (`0` clean, `1` scene failure or page error, `2` usage/precondition error).
 */
async function runSceneAudit(
  driver,
  {
    argv = [],
    landOrder = ['world'],
    landRoutes = { world: '' },
    landAliases = {},
    landOf = () => landOrder[0],
    quality = 'high',
    viewport = VIEWPORT,
  } = {},
) {
  const args = parseAuditArgs(argv, { landAliases });
  const allowParallel = args.allowParallel || Boolean(process.env[driver.env + '_ALLOW_PARALLEL']);
  const others = allowParallel ? [] : otherHeadlessChrome();
  if (others.length) {
    console.error(
      `another headless Chrome is running on this Mac (pid ${others.join(', ')}): one browser at a time. Wait for it, or set ${driver.env}_ALLOW_PARALLEL=1 to run beside it`,
    );
    return 2;
  }
  driver.longRun(+process.env[driver.env + '_MOST_S'] || 4 * 3600);
  fs.mkdirSync(driver.OUT, { recursive: true });

  let browser = null;
  let context = null;
  let page = null;
  let currentRoute;
  let pageCrashed = false;
  let holdToken = 0;
  const consoleErrors = [];

  async function launchBrowser() {
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
    context = await browser.newContext({ viewport });
    await driver.applyStorage(context, { quality });
    page = await context.newPage();
    pageCrashed = false;
    page.on('pageerror', e => consoleErrors.push(e.message));
    page.on('console', m => m.type() === 'error' && consoleErrors.push(m.text()));
    page.on('crash', () => (pageCrashed = true));
  }

  async function closeBrowserHard() {
    const old = browser;
    const pid = old?.process?.()?.pid;
    browser = context = page = null;
    currentRoute = undefined;
    if (!old) return;
    await within(10000, 'the old browser closing', old.close()).catch(() => {});
    if (pid && processAlive(pid)) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {}
      for (let i = 0; i < 50 && processAlive(pid); i++) await sleep(200);
    }
  }

  async function restartBrowser() {
    await closeBrowserHard();
    await launchBrowser();
  }

  const inPage = (fn, arg, ms = CALL_TIMEOUT_MS) => within(ms, 'the page did not answer', page.evaluate(fn, arg));
  const waitWorldIdle = (tab = page) =>
    tab.waitForFunction(
      d => window[d]?.state?.mode === 'play' && !window[d].director.ev && !window[d].director.preparing,
      driver.contract,
      {
        timeout: END_TIMEOUT_MS,
        polling: 250,
      },
    );

  async function openRoute(route) {
    currentRoute = undefined;
    const tab = page;
    const began = Date.now();
    await within(60000, 'the page did not load', tab.goto(driver.routeUrl(route), { waitUntil: 'domcontentloaded' }));
    await driver.enter(tab, null, { titledMs: LOAD_TIMEOUT_MS, readyMs: LOAD_TIMEOUT_MS, polling: 250 });
    await sleep(1600);
    const held = await within(
      ANSWER_TIMEOUT_MS,
      'the page did not answer',
      tab.evaluate(d => window[d].space?.id ?? '-', driver.contract),
    );
    currentRoute = route;
    return { seconds: (Date.now() - began) / 1000, land: held };
  }

  async function ensureLand(land) {
    const route = landRoutes[land];
    if (page && route === currentRoute && !page.isClosed() && !pageCrashed) {
      const standing = await within(
        ANSWER_TIMEOUT_MS,
        'the page did not answer',
        page.evaluate(d => {
          window[d].state.measuring = false;
          return window[d].state.mode;
        }, driver.contract),
      ).then(
        () => true,
        () => false,
      );
      if (standing) return null;
      await restartBrowser();
    }
    return openRoute(route);
  }

  async function recoverLand(land) {
    const route = landRoutes[land];
    const alive =
      !page.isClosed() &&
      !pageCrashed &&
      (await within(
        ANSWER_TIMEOUT_MS,
        'the page did not answer',
        page.evaluate(d => {
          window[d].state.measuring = false;
          return window[d].state.mode;
        }, driver.contract),
      ).then(
        () => true,
        () => false,
      ));
    if (!alive) {
      await restartBrowser();
      await openRoute(route);
      return 'a new browser, the land loaded afresh';
    }
    const ended = await within(END_TIMEOUT_MS, 'the scene ending', async () => {
      await inPage(d => window[d].endScene(), driver.contract);
      await waitWorldIdle();
    }).then(
      () => true,
      () => false,
    );
    if (ended) return 'the scene was ended';
    await openRoute(route);
    return 'the land was loaded afresh';
  }

  async function readCatalog() {
    await within(60000, 'the page did not load', page.goto(driver.routeUrl(''), { waitUntil: 'domcontentloaded' }));
    await page.waitForFunction(d => window[d]?.scenes?.length > 0, driver.contract, { timeout: 120000, polling: 250 });
    return inPage(
      d =>
        window[d].scenes.map(e => ({
          id: e.id,
          n: e.order,
          group: e.group,
          space: e.space,
          dur: e.duration,
          title: e.label,
          cast: e.cast.length,
        })),
      driver.contract,
    );
  }

  const takeStill = file =>
    within(30000, 'the still', page.screenshot({ path: file, type: 'jpeg', quality: 80 })).then(
      () => file,
      () => null,
    );

  async function playScene(scene, beats, result, signal) {
    const check = () => {
      if (signal.stopped) throw new Stopped();
    };
    const loaded = await ensureLand(scene.land);
    check();
    if (loaded) console.log(`  land ${scene.land} loaded again in ${loaded.seconds.toFixed(1)} s (the page holds "${loaded.land}")`);
    consoleErrors.length = 0;
    await inPage(readyPageForSceneInPage, { debug: driver.contract, keepHud: false, clearMeasuring: true });
    check();
    await waitWorldIdle();
    check();
    await inPage(startSceneInPage, { debug: driver.contract, id: scene.id });
    await page.waitForFunction(
      d => {
        const app = window[d];
        return (app.director.ev && app.director.ready && app.state.mode === 'scene') || (!app.director.ev && !app.director.preparing);
      },
      driver.contract,
      { timeout: PREPARE_TIMEOUT_MS, polling: 250 },
    );
    check();
    const began = await inPage(
      d => Boolean(window[d].director.ev && window[d].director.ready && window[d].state.mode === 'scene'),
      driver.contract,
    );
    if (!began) {
      const problems = await inPage(readProblemsInPage, { debug: driver.contract });
      throw new Error(
        `could not be prepared${problems.length ? ': ' + problems.map(p => p.text).join(' | ') : ' (nothing in the page log)'}`,
      );
    }
    for (const t of beats) {
      const beat = { t };
      await inPage(seekSceneInPage, { debug: driver.contract, targetSeconds: t }, SEEK_TIMEOUT_MS);
      check();
      await page.waitForFunction(
        ([d, s]) => !window[d].director.ev || window[d].director.ending || window[d].director.t >= s,
        [driver.contract, t],
        { timeout: BEAT_TIMEOUT_MS, polling: 100 },
      );
      check();
      await page.waitForFunction(fadeLiftedInPage, 'fade', { timeout: 15000, polling: 100 }).catch(() => (beat.dark = true));
      const token = ++holdToken;
      try {
        const opened = await inPage(beginBeatInPage, { debug: driver.contract, token, lensCycle: LENS_CYCLE });
        check();
        if (!opened.playing) throw new Error(`ended at ${opened.at} s, before the beat at ${t} s`);
        const still = await takeStill(path.join(driver.OUT, stillName(scene.id, t)));
        check();
        const closed = await inPage(endBeatInPage, { debug: driver.contract, hiddenFrames: HIDDEN_FRAMES, pixelDelta: PIXEL_DELTA });
        check();
        Object.assign(beat, opened, closed, { still, flags: flagsOfBeat({ ...opened, ...closed }) });
      } finally {
        await inPage(releaseLoopInPage, { debug: driver.contract, token }, 15000).catch(() => {});
      }
      result.beats.push(beat);
    }
    const logged = await inPage(readProblemsInPage, { debug: driver.contract });
    check();
    const inLog = logged.map(p => p.text.slice(0, 60));
    const fromConsole = consoleErrors
      .map(text => text.replace(/^(Uncaught\s+)?Error:\s*/, '').trim())
      .filter(text => text && !inLog.some(start => start.includes(text.slice(0, 40))))
      .map(text => ({ kind: 'console', n: 1, text: text.slice(0, 400) }));
    result.problems = [...logged, ...fromConsole];
    await inPage(d => window[d].endScene(), driver.contract);
    await waitWorldIdle();
    await sleep(300);
  }

  async function auditScene(scene, report) {
    const result = {
      id: scene.id,
      land: scene.land,
      space: scene.space,
      dur: scene.dur,
      title: scene.title,
      status: 'ok',
      reason: '',
      beats: [],
      problems: [],
      flags: [],
    };
    const signal = { stopped: false };
    const began = Date.now();
    try {
      const beats = beatTimes(scene.dur, args.beats);
      await within(SCENE_TIMEOUT_MS + 2000 * scene.dur, `scene ${scene.id}`, playScene(scene, beats, result, signal));
    } catch (error) {
      signal.stopped = true;
      result.status = 'failed';
      result.reason = describeError(error);
    }
    result.flags = flagsOfScene(result);
    console.log(formatAuditRow(result, (Date.now() - began) / 1000));
    let landBack = true;
    if (result.status !== 'ok') {
      try {
        console.log(`  ${scene.land}: ${await recoverLand(scene.land)}`);
      } catch (error) {
        landBack = false;
        result.reason += `; and the land would not come back: ${describeError(error)}`;
      }
    }
    report.scenes.push(result);
    saveAuditReport(driver.OUT, report);
    return { result, landBack };
  }

  try {
    await launchBrowser();
    const catalog = await readCatalog();
    let selected = catalog.filter(
      s => (!args.lands.length || args.lands.includes(landOf(s))) && (!args.only.length || args.only.includes(s.id)),
    );
    const unknownIds = args.only.filter(id => !catalog.some(s => s.id === id));
    const unknownLands = args.lands.filter(land => !landOrder.includes(land));
    if (unknownIds.length || unknownLands.length) {
      console.error(`unknown scene ids: ${unknownIds.join(', ') || '-'}   unknown lands: ${unknownLands.join(', ') || '-'}`);
      console.error(`lands are ${landOrder.join(', ')}; ${catalog.length} scenes are in the page catalog`);
      return 2;
    }
    if (!selected.length) {
      console.error(
        `no scene matches ${args.lands.length ? `lands ${args.lands.join(',')} ` : ''}${args.only.length ? `ids ${args.only.join(',')}` : ''}`,
      );
      return 2;
    }
    if (args.sample > 0 && selected.length > args.sample) {
      const avoid = [...new Set([...args.avoid, ...readLastSample(args.lastSampleFile)])];
      const picked = new Set(
        deterministicSample(
          selected.map(s => s.id),
          args.sample,
          args.seed,
          'audit',
          avoid,
        ),
      );
      selected = selected.filter(s => picked.has(s.id));
    }
    for (const scene of selected) scene.land = landOf(scene);
    const lands = landOrder.filter(land => selected.some(s => s.land === land));
    if (args.list) {
      console.log(
        `${selected.length} of ${catalog.length} scenes in ${lands.length} lands, ${selected.reduce((n, s) => n + s.dur, 0).toFixed(0)} s of scene in all\n`,
      );
      for (const s of selected) {
        console.log(
          `${s.id.padEnd(20)}${s.land.padEnd(6)}${String(s.dur).padStart(3)}s  ${String(s.space).padEnd(14)}cast ${String(s.cast).padStart(2)}  ${s.title}`,
        );
      }
      return 0;
    }
    const report = {
      at: new Date().toLocaleString('sv-SE').slice(0, 16),
      beats: args.beats,
      rows: args.rows,
      lands,
      sheets: [],
      scenes: [],
      wall: 0,
    };
    const began = Date.now();
    console.log(
      `scene audit: ${selected.length} of ${catalog.length} scenes in ${lands.length} lands, beats at ${args.beats.map(b => b * 100 + '%').join(', ')}`,
    );
    for (const land of lands) {
      const scenes = selected.filter(s => s.land === land);
      console.log(`\nland ${land}: ${scenes.length} scenes`);
      let landLost = '';
      try {
        const loaded = await ensureLand(land);
        if (loaded) console.log(`  loaded in ${loaded.seconds.toFixed(1)} s (the page holds "${loaded.land}")`);
      } catch (error) {
        landLost = `land could not be loaded: ${describeError(error)}`;
        await restartBrowser().catch(() => {});
      }
      const results = [];
      for (const scene of scenes) {
        if (!landLost && driver.yieldIfGate && page && (await driver.yieldIfGate({ page })).yielded) {
          try {
            await ensureLand(land);
          } catch (error) {
            landLost = `land could not be reloaded after gate yield: ${describeError(error)}`;
          }
        }
        if (landLost) {
          const result = failedAuditResult(scene, landLost);
          report.scenes.push(result);
          results.push(result);
          console.log(formatAuditRow(result, 0));
          continue;
        }
        const { result, landBack } = await auditScene(scene, report);
        results.push(result);
        if (!landBack) landLost = `the land would not come back after ${scene.id} failed`;
      }
      if (!browser) await launchBrowser();
      report.sheets.push(
        ...(await writeAuditSheets({ browser, within, outDir: driver.OUT, viewport, land, results, report }).catch(error => {
          console.log(`  sheets could not be written: ${describeError(error)}`);
          return [];
        })),
      );
      if (report.sheets.length) console.log(`  sheets: ${report.sheets.map(file => path.basename(file)).join('  ')}`);
      saveAuditReport(driver.OUT, report);
    }
    report.wall = (Date.now() - began) / 60000;
    saveAuditReport(driver.OUT, report);
    if (args.lastSampleFile) {
      writeLastSample(
        args.lastSampleFile,
        selected.map(s => s.id),
      );
    }
    printAuditSummary(report, driver.OUT);
    return report.scenes.some(r => r.status !== 'ok' || r.flags.includes(PAGE_ERROR)) ? 1 : 0;
  } finally {
    await closeBrowserHard();
  }
}

module.exports = { Stopped, TimedOut, within, otherHeadlessChrome, runSceneAudit };
