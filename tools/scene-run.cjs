// Generic scene playback runners and shared page helpers built on a Roamwright page driver.
// Covers single-scene still capture (`captureSceneStills`), directional shadow half-width sampling
// (`measureSceneShadow`), and multi-scene full-duration contact-strip watching (`watchScenes`), plus
// the self-contained page-side seek/start/release helpers shared by batch, benchmark, and audit tools.
'use strict';
const fs = require('fs');
const { slugify } = require('./stills.cjs');
const { sceneInGroup } = require('../runtime/pages/page-contract.js');

/**
 * Parses a scene specification of the form `<id>` or `<id>:<t1,t2,...>` (or `<id>@<t1,t2,...>`).
 *
 * @param {string} spec Scene identifier with optional beat times.
 * @returns {{ id: string, times: number[] | null }}
 */
function parseSceneSpec(spec) {
  const [id, timesStr] = String(spec).split(/[:@]/);
  if (!timesStr) return { id, times: null };
  const times = timesStr
    .split(',')
    .map(Number)
    .filter(n => Number.isFinite(n))
    .sort((a, b) => a - b);
  return { id, times };
}

/**
 * Parses CLI options for `watchScenes`.
 *
 * @param {string[]} argv Raw CLI arguments (excluding `node` and script path).
 * @returns {{ step: number, columns: number, group: string, from: number, until: number, part: number, parts: number, fast: boolean, repeat: number, ids: string[] }}
 */
function parseWatchArgs(argv) {
  const option = (name, otherwise) => (argv.find(a => a.startsWith(`--${name}=`)) || '').split('=')[1] || otherwise;
  const [part, parts] = option('part', '1/1').split('/').map(Number);
  return {
    step: +option('step', 2),
    columns: +option('cols', 4),
    group: option('group', ''),
    from: +option('from', 0.5),
    until: +option('to', 0),
    part,
    parts,
    fast: argv.includes('--fast'),
    repeat: Math.max(1, Math.floor(+option('repeat', 1) || 1)),
    ids: argv.filter(a => !a.startsWith('--')),
  };
}

/**
 * Resolves a scene's starting route through a caller-supplied mapper, defaulting to `''`.
 *
 * @param {object} scene Catalog entry (`{ id, space, group }`).
 * @param {Function} [routeFor] Optional `(scene) => string` mapper.
 * @returns {string}
 */
function routeForScene(scene, routeFor) {
  return typeof routeFor === 'function' ? routeFor(scene) : '';
}

/**
 * Starts a scene inside the page by exact id, exact title, or title substring.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, query: string }} arg
 */
function startSceneByQueryInPage({ debug, query }) {
  window[debug].startScene(query);
}

/**
 * Starts a scene inside the page by exact event id, and asks again until the director has taken it: a world may pass over
 * a start that comes while the page is not yet ready to play (still entering a land, or on its title), and a start asked
 * once at a fixed moment after a route opens lost that race now and then. Resolves whether the director took the scene
 * within `acceptMs` (true at once where the contract has no director to ask).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string, acceptMs?: number, everyMs?: number }} arg
 * @returns {boolean|Promise<boolean>}
 */
function startSceneInPage({ debug, id, acceptMs = 30000, everyMs = 100 }) {
  const app = window[debug];
  const taken = () => {
    const d = app.director;
    if (!d) return true;
    return Boolean((d.ev && (d.ev.id ?? id) === id) || (d.preparing && (d.preparing.id ?? id) === id));
  };
  app.startScene(id);
  if (taken()) return true;
  const t0 = performance.now();
  return new Promise(resolve => {
    const ask = setInterval(() => {
      if (!taken()) app.startScene(id);
      if (taken() || performance.now() - t0 > acceptMs) {
        clearInterval(ask);
        resolve(taken());
      }
    }, everyMs);
  });
}

/**
 * Clears the diagnostic log and optionally hides debug/perf overlays before starting a scene.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, keepHud?: boolean, perfId?: string, clearMeasuring?: boolean }} arg
 */
function readyPageForSceneInPage({ debug, keepHud = false, perfId = 'perf', clearMeasuring = false }) {
  const app = window[debug];
  app.clearLog();
  if (clearMeasuring) app.state.measuring = false;
  if (!keepHud) {
    app.state.debug = false;
    const perfBox = document.getElementById(perfId);
    if (perfBox) perfBox.hidden = true;
  }
}

/**
 * Steps a playing scene forward via `step(dt)` while holding `state.measuring`, leaving a short
 * real-time settle window before `targetSeconds`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, targetSeconds: number, settleSeconds?: number, flushMs?: number, clearPerfLog?: boolean, resetPerfLast?: boolean, unpause?: boolean }} arg
 */
function seekSceneInPage({
  debug,
  targetSeconds,
  settleSeconds = 1.25,
  flushMs = 120,
  clearPerfLog = false,
  clearAllLog = false,
  resetPerfLast = false,
  unpause = false,
}) {
  const app = window[debug];
  if (unpause) app.director.paused = false;
  const jumpTo = Math.max(0, targetSeconds - settleSeconds);
  if (app.director.t >= jumpTo || typeof app.step !== 'function') return null;
  app.state.measuring = true;
  return (async () => {
    try {
      let sliceStart = performance.now();
      while (app.director.ev && !app.director.ending && app.director.t < jumpTo) {
        const dt = Math.min(0.05, jumpTo - app.director.t);
        if (dt <= 1e-4) break;
        app.step(dt);
        if (performance.now() - sliceStart > 22) {
          await new Promise(resolve => setTimeout(resolve, 0));
          sliceStart = performance.now();
        }
      }
    } finally {
      if (resetPerfLast) {
        if (app.frameStats) app.frameStats.last = 0;
        app.state.measuring = false;
      } else {
        await new Promise(resolve =>
          requestAnimationFrame(() =>
            setTimeout(() => {
              app.state.measuring = false;
              resolve();
            }, flushMs),
          ),
        );
      }
    }
    if (clearAllLog) {
      app.clearLog();
    } else if (clearPerfLog) {
      const hasErrors = app.log().some(entry => entry.kind === 'error' || entry.kind === 'warn');
      if (!hasErrors) app.clearLog();
    }
  })();
}

/**
 * Waits until a started scene finishes preparing and returns whether it is ready to play.
 *
 * @param {object} page Playwright page.
 * @param {string} debug Global debug object name on `window`.
 * @param {number} [timeout=120000]
 * @returns {Promise<boolean>}
 */
async function waitSceneReady(page, debug, timeout = 120000) {
  await page.waitForFunction(
    d => {
      const dir = window[d].director;
      return (dir.ev && dir.ready) || (!dir.ev && !dir.preparing);
    },
    debug,
    { timeout },
  );
  return page.evaluate(d => Boolean(window[d].director.ev && window[d].director.ready), debug);
}

/**
 * Releases a held frame loop (`state.measuring = false`) after one rAF and a short delay,
 * only when the caller's hold token still matches.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, token?: number, holdKey?: string, flushMs?: number }} arg
 */
function releaseLoopInPage({ debug, token, holdKey = '__sceneAuditHold', flushMs = 120 }) {
  if (token !== undefined && window[holdKey] !== token) return false;
  if (token !== undefined) window[holdKey] = null;
  return new Promise(resolve =>
    requestAnimationFrame(() =>
      setTimeout(() => {
        window[debug].state.measuring = false;
        resolve(true);
      }, flushMs),
    ),
  );
}

/**
 * Returns true once the page's scene transition fade overlay has lifted (opacity < 0.03).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {string} [fadeId='fade']
 * @returns {boolean}
 */
function fadeLiftedInPage(fadeId = 'fade') {
  const fade = document.getElementById(fadeId);
  return !fade || Number(getComputedStyle(fade).opacity) < 0.03;
}

/**
 * Reads filtered diagnostic log entries (`error`, `warn`, `perf`) from `window[debug].log()`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, kinds?: string[] }} arg
 * @returns {Array<{ kind: string, n: number, text: string }>}
 */
function readProblemsInPage({ debug, kinds = ['error', 'warn', 'perf'] }) {
  return window[debug]
    .log()
    .filter(entry => kinds.includes(entry.kind))
    .map(entry => ({ kind: entry.kind, n: entry.n || 1, text: String(entry.text).slice(0, 400) }));
}

/**
 * Plays one scene and saves JPEG stills at the given timestamps (`<OUT>/<slug>-<t>.jpg`).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} [options.address=''] Starting route address.
 * @param {string} options.id Scene id or title substring.
 * @param {number[]} options.times Scene timestamps (seconds) at which to capture stills.
 * @param {string} [options.quality='high']
 */
async function captureSceneStills(driver, { address = '', id, times, quality = 'high' }) {
  const name = slugify(id);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width: 1120, height: 630 } });
  await driver.applyStorage(page, { quality });
  const errs = new Set();
  page.on('pageerror', e => errs.add('PAGE ' + e.message.slice(0, 200)));
  page.on('console', m => m.type() === 'error' && errs.add('console ' + m.text().slice(0, 200)));
  await driver.enter(page, driver.routeUrl(address), { waitUntil: 'load', titledMs: 180000 });
  await page.waitForTimeout(2500);
  await page.evaluate(startSceneByQueryInPage, { debug: driver.contract, query: id });
  for (const t of times.map(Number)) {
    await page.waitForFunction(([d, s]) => window[d].director.ev && window[d].director.t >= s, [driver.contract, t], {
      timeout: 120000,
    });
    await page.screenshot({ path: `${driver.OUT}/${name}-${String(t).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 72 });
  }
  console.log(id, 'stills', times.join(','), errs.size ? [...errs].join('\n') : 'no errors');
  await driver.closeBrowser(browser, 8000);
}

/**
 * Plays one scene and prints the primary shadow-casting directional light's shadow half-width each second.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} [options.address=''] Starting route address.
 * @param {string} options.id Scene id or title substring.
 * @param {number} [options.seconds=40] Number of 1-second samples to collect.
 * @param {string} [options.quality='high']
 */
async function measureSceneShadow(driver, { address = '', id, seconds = 40, quality = 'high' }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width: 1120, height: 630 } });
  await driver.applyStorage(page, { quality });
  const errs = new Set();
  page.on('pageerror', e => errs.add('PAGE ' + e.message.slice(0, 200)));
  page.on('console', m => m.type() === 'error' && errs.add('console ' + m.text().slice(0, 200)));
  await driver.enter(page, driver.routeUrl(address), { waitUntil: 'load', titledMs: 180000 });
  await page.waitForTimeout(2500);
  await page.evaluate(startSceneByQueryInPage, { debug: driver.contract, query: id });
  await page.waitForFunction(d => window[d].director.ev && window[d].director.t > 0.5, driver.contract, { timeout: 120000 });
  const seen = [];
  for (let k = 0; k < +seconds; k++) {
    seen.push(
      await page.evaluate(d => {
        const app = window[d];
        let sun = null;
        app.scene.traverse(o => {
          if (o.isDirectionalLight && o.castShadow) sun = o;
        });
        return Math.round(app.director.t) + ':' + (sun ? sun.shadow.camera.right.toFixed(0) : '?');
      }, driver.contract),
    );
    await page.waitForTimeout(1000);
  }
  console.log(seen.join(' '));
  console.log(id, 'stills', String(seconds), errs.size ? [...errs].join('\n') : 'no errors');
  await browser.close();
}

/**
 * Watches one or many scenes from start to finish at fixed time steps, saving a contact strip per scene
 * (`<OUT>/<nnn>-<id>.jpg`) and a JSON summary (`<OUT>/watch-<part>.json`).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} [options.argv=[]] Raw CLI args (`--fast`, `--step=`, `--cols=`, `--group=`, `--from=`, `--to=`, `--part=k/n`, `--repeat=2`, ids).
 * @param {Function} [options.routeFor] Maps a scene catalog entry `{ id, space, group }` to a starting route string.
 * @param {number} [options.tileWidth=480]
 * @param {number} [options.tileHeight=270]
 * @param {string} [options.quality='high']
 * @returns {Promise<boolean>} True if every watched scene succeeded without throwing.
 */
async function watchScenes(driver, { argv = [], routeFor, tileWidth = 480, tileHeight = 270, quality = 'high' } = {}) {
  const { step, columns, group, from, until, part, parts, fast, repeat, ids } = parseWatchArgs(argv);
  driver.longRun(+process.env[driver.env + '_MOST_S'] || 4 * 3600);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: tileWidth * 2, height: tileHeight * 2 } });
  await driver.applyStorage(ctx, { quality });
  const page = await ctx.newPage();
  const sheet = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGE ' + e.message.slice(0, 200)));
  page.on('console', m => m.type() === 'error' && errors.push('console ' + m.text().slice(0, 200)));

  let route = null;
  async function open(to) {
    await driver.enter(page, driver.routeUrl(to), { titledMs: 180000 });
    await page.waitForTimeout(2000);
    route = to;
  }
  await open('');
  const catalog = await page.evaluate(
    d =>
      window[d].scenes.map(e => ({
        n: e.order,
        id: e.id,
        space: e.space,
        dur: e.duration,
        title: e.label,
        group: e.group,
      })),
    driver.contract,
  );
  let list = ids.length ? ids.map(id => catalog.find(e => e.id === id) || id) : catalog.filter(e => sceneInGroup(e, group));
  const unknown = list.filter(e => typeof e === 'string');
  if (unknown.length) throw new Error('no scene called ' + unknown.join(', '));
  list = list
    .filter((_, i) => i % parts === part - 1)
    .sort((a, b) => routeForScene(a, routeFor).localeCompare(routeForScene(b, routeFor)) || a.n - b.n);
  const visits = list.flatMap(scene => Array.from({ length: repeat }, (_, index) => ({ scene, visit: index + 1 })));

  const report = [];
  for (const { scene, visit } of visits) {
    if (driver.yieldTurn && (await driver.yieldTurn({ page })).yielded) {
      route = null;
    }
    const to = routeForScene(scene, routeFor);
    try {
      if (to !== route) await open(to);
      errors.length = 0;
      await page.evaluate(readyPageForSceneInPage, { debug: driver.contract, keepHud: false });
      await page.evaluate(startSceneInPage, { debug: driver.contract, id: scene.id });
      if (!(await waitSceneReady(page, driver.contract, 180000))) {
        throw new Error('the scene could not be prepared');
      }
      const tiles = [];
      const grounds = await page.evaluate(d => {
        const app = window[d];
        const anchor = app.director.A;
        const at = app.spaces?.[app.director.ev.space]?.ground;
        if (!at) return '';
        const base = at(anchor.x, anchor.z);
        return Object.keys(app.director.ev.cast)
          .map(id => app.actors[id])
          .filter(Boolean)
          .map(a => `${a.id} ${(at(a.x, a.z) - base).toFixed(1)}`)
          .join(', ');
      }, driver.contract);
      for (let t = from; t <= (until || scene.dur - 0.2); t += step) {
        if (fast) await page.evaluate(seekSceneInPage, { debug: driver.contract, targetSeconds: t, settleSeconds: 0.5, flushMs: 32 });
        await page.waitForFunction(
          ([d, s]) => !window[d].director.ev || window[d].director.ending || window[d].director.t >= s,
          [driver.contract, t],
          { timeout: 120000 },
        );
        const at = await page.evaluate(d => {
          const app = window[d];
          return app.director.ev && !app.director.ending ? [app.director.t, app.frameStats.fps] : null;
        }, driver.contract);
        if (!at) break;
        const shot = await page.locator(driver.canvasSelector).screenshot({ type: 'jpeg', quality: 82 });
        tiles.push({ t: at[0], fps: at[1], jpg: shot.toString('base64') });
      }
      // Give the closing cues their turn even when the last tile falls before them.
      if (fast && !until)
        await page.evaluate(seekSceneInPage, { debug: driver.contract, targetSeconds: scene.dur, settleSeconds: 0.15, flushMs: 32 });
      const problems = await page.evaluate(
        d =>
          window[d]
            .log()
            .filter(e => e.kind === 'error' || e.kind === 'warn')
            .map(e => e.kind + ' ' + e.text.slice(0, 160)),
        driver.contract,
      );
      await page.evaluate(d => window[d].endScene(), driver.contract);
      await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, driver.contract, { timeout: 60000 });
      await sheet.setViewportSize({ width: tileWidth * columns, height: tileHeight * Math.ceil(tiles.length / columns) });
      await sheet.setContent(
        `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${columns},${tileWidth}px)">` +
          tiles
            .map(
              ({ t, fps, jpg }) =>
                `<div style="position:relative;height:${tileHeight}px"><img src="data:image/jpeg;base64,${jpg}" style="width:${tileWidth}px;height:${tileHeight}px;display:block"><b style="position:absolute;left:6px;top:4px;color:#fff;font:14px sans-serif;text-shadow:0 0 3px #000">${scene.id} ${t.toFixed(1)} s${fast ? '' : ` · ${fps.toFixed(0)} fps`}</b></div>`,
            )
            .join('') +
          '</body>',
      );
      await sheet.waitForTimeout(300);
      await sheet.screenshot({
        path: `${driver.OUT}/${String(scene.n).padStart(3, '0')}-${scene.id}${repeat > 1 ? `-${visit}` : ''}.jpg`,
        type: 'jpeg',
        quality: 80,
      });
      const lowest = Math.min(...tiles.map(tile => tile.fps));
      report.push({
        n: scene.n,
        id: scene.id,
        dur: scene.dur,
        tiles: tiles.length,
        lowestFps: fast ? null : +lowest.toFixed(1),
        problems: [...problems, ...errors],
      });
      console.log(
        scene.n,
        scene.id,
        `${tiles.length} tiles${repeat > 1 ? `, visit ${visit}/${repeat}` : ''}${fast ? ' (accelerated)' : `, lowest ${lowest.toFixed(0)} fps`}`,
        problems.length + errors.length ? [...problems, ...errors].join(' | ') : '',
      );
      if (grounds) console.log('  ground from the anchor:', grounds);
    } catch (e) {
      report.push({ n: scene.n, id: scene.id, failed: e.message.slice(0, 200) });
      console.log(scene.n, scene.id, 'FAILED', e.message.slice(0, 200));
      route = null;
    }
    fs.writeFileSync(`${driver.OUT}/watch-${part}.json`, JSON.stringify(report, null, 1));
  }
  await driver.closeBrowser(browser, 8000);
  return !report.some(r => r.failed);
}

module.exports = {
  parseSceneSpec,
  parseWatchArgs,
  routeForScene,
  startSceneByQueryInPage,
  startSceneInPage,
  readyPageForSceneInPage,
  seekSceneInPage,
  waitSceneReady,
  releaseLoopInPage,
  fadeLiftedInPage,
  readProblemsInPage,
  captureSceneStills,
  measureSceneShadow,
  watchScenes,
};
