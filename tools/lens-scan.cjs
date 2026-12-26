// Scans a world's films in headless Chromium using lens-clear.cjs + lens-sample.cjs without drawing intermediate frames,
// writes JSON results per shard and worst-first Markdown lists, and captures verification stills onto one contact sheet.
//   const { runLensLook, runLensScan, runLensStills, formatLensMarkdown } = require('roamwright/tools/lens-scan.cjs');
'use strict';
const fs = require('fs');
const path = require('path');
const { writeContactSheet } = require('./contact-sheet.cjs');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');
const { fadeLiftedInPage, readyPageForSceneInPage, startSceneInPage, waitSceneReady } = require('./scene-run.cjs');
const { slugify } = require('./stills.cjs');

// What stands over the world and is hidden in a still.
const OVERLAYS = `#debug-c, #debug-t, ${INFO_CARD_PARTS.card}, #keys, .card, #sc-card, #sc-player, #sc-fade, #fade`;

const VIEWPORT = { width: 1280, height: 720 };
const RECYCLE_EVERY = 45; // recycle the browser every N scenes so retained geometry stays lean across hundreds of films
const SCENE_TIMEOUT_MS = 120000;

/** Combines lens-clear.cjs, lens-sample.cjs and lens-why.cjs into one init script that opts into position retention. */
function lensPageScript() {
  const wrap = file => `(module => { ${fs.readFileSync(path.join(__dirname, file), 'utf8')}\nreturn module.exports; })({ exports: {} })`;
  return `window.__roamwrightRetainPositions = true;
window.__lens = Object.assign({}, ${['lens-clear.cjs', 'lens-sample.cjs', 'lens-why.cjs'].map(wrap).join(',\n')});`;
}

/** Parses CLI flags for `runLensScan` / `runLensStills`. */
function parseLensScanArgs(argv) {
  const flag = name => {
    const found = argv.find(a => a.startsWith(`--${name}=`));
    return found ? found.slice(name.length + 3) : '';
  };
  const [part, parts] = (flag('part') || '1/1').split('/').map(Number);
  return {
    part: part || 1,
    parts: parts || 1,
    only: flag('only')
      ? flag('only')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      : [],
    skip: flag('skip')
      ? flag('skip')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      : [],
    step: +(flag('step') || 0.1), // seconds between raycast samples
    worldDt: +(flag('dt') || 0.05), // seconds per simulation step
    times: +flag('times') || 1, // no two plays of a film are quite the same: how often each is scanned
    why: argv.includes('--why'), // say how far off the camera's own forecast was at each fault (lens-why.cjs)
    stills: flag('stills'), // JSON array of { film, t, label, route? } to shoot onto a sheet
    sheet: flag('sheet') || 'lens-sheet.jpg',
    out: flag('out') || '',
    quality: flag('quality') || 'high',
    hide: flag('hide') || OVERLAYS,
  };
}

/** Runs one film from start to finish in the page, sampling lens obstructions at `sampleStep` intervals without drawing. */
async function scanFilmInPage({ debug, sampleStep = 0.1, worldDt = 0.05, why = false }) {
  const lens = window.__lens,
    app = window[debug],
    ev = app.director?.ev;
  if (!ev) throw new Error('no active scene');
  app.state.measuring = true;
  app.director.sight?.settle(); // these frames are not played in their own time: what the camera is to do is made at once
  const judge = lens.createLensJudge();
  const sample = lens.createLensSampler(app, lens, { screen: { width: innerWidth, height: innerHeight } });
  const reasons = why ? lens.createLensReasons(app, lens) : null;
  // a step is longer than a frame of a film that is watched, and in each of those the camera looks ahead for a while
  const { sight: camera } = app.director,
    frames = Math.round(worldDt * 60) - 1;
  let shown = 0, // seconds of faces in the picture, of those that nothing hides, and of these as far as they are turned to the lens
    seen = 0,
    front = 0,
    nextSample = 0,
    slice = performance.now(),
    moved = slice;
  const PATIENCE = 12000;
  try {
    while (app.director.ev === ev && !app.director.ending && app.director.t < ev.dur - 0.05) {
      const before = app.director.t;
      app.step(worldDt);
      const now = app.director.t;
      if (now <= before) {
        if (performance.now() - moved > PATIENCE) break;
        await new Promise(resolve => setTimeout(resolve, 25));
        continue;
      }
      moved = performance.now();
      for (let i = 0; i < frames; i++) camera?.lookAhead?.(app.director, ev);
      if (now >= nextSample - 1e-4) {
        const frame = sample(now, sampleStep, ev.id);
        judge.frame(frame);
        shown += (frame.faces?.shown ?? 0) * sampleStep;
        seen += (frame.faces?.seen ?? 0) * sampleStep;
        front += (frame.faces?.front ?? 0) * sampleStep;
        reasons?.note(frame);
        nextSample = now + sampleStep;
      }
      if (performance.now() - slice > 45) {
        await new Promise(resolve => setTimeout(resolve, 0));
        slice = performance.now();
      }
    }
  } finally {
    app.state.measuring = false;
  }
  const sight = app.director?.sight?.summary() ?? null;
  const faults = judge.faults(),
    found = {
      film: ev.id,
      dur: ev.dur,
      spans: judge.spans(),
      sight,
      shown: +shown.toFixed(1),
      seen: +seen.toFixed(1),
      front: +front.toFixed(1),
    };
  return reasons ? { ...found, faults: reasons.explain(faults), strays: reasons.strays(), faces: reasons.faces() } : { ...found, faults };
}

/** Formats ranked obstructions into a Markdown report (worst first): film, time, blocker, seconds (+ target & coverage). */
function formatLensMarkdown(rows, { totalFilms = 0, failedFilms = [] } = {}) {
  const sorted = [...rows].sort((a, b) => (b.severity ?? 0) - (a.severity ?? 0) || a.film.localeCompare(b.film) || a.t - b.t);
  const lines = [
    '# Blocked film lenses',
    '',
    `Scanned ${totalFilms} films${failedFilms.length ? ` (${failedFilms.length} failed: ${failedFilms.join(', ')})` : ''}. Found ${sorted.length} blocked shots, listed worst first.`,
    '',
    '| # | Film | Time (s) | Blocker | Seconds | Target | Cover | Width |',
    '| ---: | --- | ---: | --- | ---: | --- | ---: | ---: |',
  ];
  sorted.forEach((r, i) => {
    const coverPct = `${Math.round(Math.max(r.faceCover || 0, r.pictureCover || 0) * 100)}%`;
    const widthPct = `${((r.widthShare || 0) * 100).toFixed(1)}%`;
    lines.push(
      `| ${i + 1} | \`${r.film}\` | ${Number(r.t).toFixed(1)} | ${r.blocker} | ${Number(r.duration).toFixed(1)} | ${r.targetId} (${r.targetKind}) | ${coverPct} | ${widthPct} |`,
    );
  });
  return lines.join('\n') + '\n';
}

/**
 * Scans all (or a shard of) scenes in a world, grouping by route and space for speed and recycling the browser periodically.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} [options.argv=[]] CLI arguments.
 * @param {(scene: object) => string} options.routeFor Maps a scene catalog entry to its starting route.
 * @returns {Promise<{ scanned: number, failed: string[], faults: object[] }>}
 */
async function runLensScan(driver, { argv = [], routeFor = () => '' } = {}) {
  const args = parseLensScanArgs(argv);
  driver.longRun(+process.env[driver.env + '_MOST_S'] || 3600);
  fs.mkdirSync(driver.OUT, { recursive: true });
  const outFile = args.out ? path.resolve(driver.OUT, args.out) : path.join(driver.OUT, `lens-scan-${args.part}of${args.parts}.json`);

  let browser = null,
    context = null,
    page = null,
    route = null,
    sinceRecycle = 0;

  async function launch() {
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
    context = await browser.newContext({ viewport: VIEWPORT });
    await driver.applyStorage(context, { quality: args.quality, muted: '1' });
    await context.addInitScript({ content: lensPageScript() });
    page = await context.newPage();
    route = null;
    sinceRecycle = 0;
  }
  async function close() {
    if (browser) await driver.closeBrowser(browser, 8000).catch(() => {});
    browser = context = page = null;
    route = null;
  }
  async function open(to) {
    await driver.enter(page, driver.routeUrl(to), { titledMs: 180000 });
    await page.waitForFunction(fadeLiftedInPage, undefined, { timeout: 30000 });
    await page.waitForTimeout(1200);
    route = to;
  }

  await launch();
  await open('');
  const catalog = await page.evaluate(
    d => window[d].scenes.map(e => ({ n: e.order, id: e.id, space: e.space, dur: e.duration, label: e.label, group: e.group })),
    driver.contract,
  );
  let list = args.only.length
    ? args.only.map(id => {
        const found = catalog.find(s => s.id === id);
        if (!found) throw new Error(`Unknown scene id: ${id}`);
        return found;
      })
    : catalog;
  if (args.skip.length) {
    const skipSet = new Set(args.skip);
    list = list.filter(s => !skipSet.has(s.id));
  }
  // Group by route then space so scenes sharing a land/room stay together before sharding into contiguous chunks.
  list = [...list].sort((a, b) => routeFor(a).localeCompare(routeFor(b)) || a.space.localeCompare(b.space) || a.n - b.n);
  if (args.parts > 1) {
    const start = Math.floor(((args.part - 1) * list.length) / args.parts);
    const end = Math.floor((args.part * list.length) / args.parts);
    list = list.slice(start, end);
  }

  if (args.times > 1) list = list.flatMap(scene => Array(args.times).fill(scene));
  const results = [];
  const failed = [];
  for (let i = 0; i < list.length; i++) {
    const scene = list[i];
    const to = routeFor(scene);
    try {
      if (sinceRecycle >= RECYCLE_EVERY) {
        await close();
        await launch();
      }
      // between two films the turn goes to a lane that waits
      if (driver.yieldTurn && (await driver.yieldTurn({ page })).yielded) route = null;
      if (to !== route) await open(to);
      await page.evaluate(readyPageForSceneInPage, { debug: driver.contract, keepHud: false });
      const started = await page.evaluate(startSceneInPage, { debug: driver.contract, id: scene.id });
      if (!started || !(await waitSceneReady(page, driver.contract, SCENE_TIMEOUT_MS))) throw new Error('scene not ready');
      const res = await page.evaluate(scanFilmInPage, {
        debug: driver.contract,
        sampleStep: args.step,
        worldDt: args.worldDt,
        why: args.why,
      });
      results.push(res);
      await page.evaluate(d => window[d].endScene(), driver.contract);
      await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, driver.contract, { timeout: 60000 });
      sinceRecycle++;
      if (res.faults.length) {
        const top = res.faults[0];
        console.log(
          `[${i + 1}/${list.length}] ${scene.id}: ${res.faults.length} blocked (worst: ${top.t}s ${top.blocker} ${top.duration}s)`,
        );
      } else if ((i + 1) % 20 === 0 || i + 1 === list.length) {
        console.log(`[${i + 1}/${list.length}] ${scene.id}: clear`);
      }
    } catch (error) {
      failed.push(scene.id);
      console.log(`[${i + 1}/${list.length}] ${scene.id}: FAILED ${error.message.slice(0, 160)}`);
      await close();
      await launch();
    }
    if ((i + 1) % 10 === 0 || i + 1 === list.length) {
      fs.writeFileSync(outFile, JSON.stringify({ part: args.part, parts: args.parts, scanned: results.length, failed, results }, null, 1));
    }
  }
  await close();
  const faults = results.flatMap(r => r.faults).sort((a, b) => b.severity - a.severity || a.film.localeCompare(b.film));
  fs.writeFileSync(
    outFile,
    JSON.stringify({ part: args.part, parts: args.parts, scanned: results.length, failed, results, faults }, null, 1),
  );
  console.log(
    `lens-scan ${args.part}/${args.parts}: scanned ${results.length}/${list.length}, ${faults.length} faults, ${failed.length} failed -> ${outFile}`,
  );
  return { scanned: results.length, failed, faults };
}

/**
 * Captures verification stills at specific `(film, t)` timestamps onto one labelled contact sheet (`<OUT>/<sheet>`).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {{ items: Array<{ film: string, t: number, label?: string, route?: string }>, routeFor?: Function, sheet?: string,
 *   quality?: string, hide?: string, columns?: number }} options
 */
async function runLensStills(
  driver,
  { items, routeFor = () => '', sheet = 'lens-sheet.jpg', quality = 'high', hide = OVERLAYS, columns = 5 },
) {
  driver.longRun(600);
  fs.mkdirSync(driver.OUT, { recursive: true });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const context = await browser.newContext({ viewport: VIEWPORT });
  await driver.applyStorage(context, { quality, muted: '1' });
  const page = await context.newPage();
  let route = null;
  const open = async to => {
    await driver.enter(page, driver.routeUrl(to), { titledMs: 180000 });
    await page.waitForFunction(fadeLiftedInPage, undefined, { timeout: 30000 });
    await page.waitForTimeout(1400);
    if (hide) await page.addStyleTag({ content: `${hide} { display: none !important; }` });
    route = to;
  };
  await open('');
  const catalog = await page.evaluate(
    d => window[d].scenes.map(e => ({ n: e.order, id: e.id, space: e.space, dur: e.duration, group: e.group })),
    driver.contract,
  );
  const tiles = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const scene = catalog.find(s => s.id === item.film);
    if (!scene) throw new Error(`Unknown scene id: ${item.film}`);
    const to = item.route ?? routeFor(scene);
    if (driver.yieldTurn && (await driver.yieldTurn({ page })).yielded) route = null;
    if (to !== route) await open(to);
    await page.evaluate(readyPageForSceneInPage, { debug: driver.contract, keepHud: false });
    if (
      !(await page.evaluate(startSceneInPage, { debug: driver.contract, id: item.film })) ||
      !(await waitSceneReady(page, driver.contract))
    )
      throw new Error(`could not prepare ${item.film}`);
    // Step deterministically to item.t and keep measuring=true across the screenshot so live RAF does not drift past it.
    await page.evaluate(
      async ({ debug, target }) => {
        const app = window[debug];
        app.state.measuring = true;
        app.director.sight?.settle();
        let slice = performance.now();
        while (app.director.ev && !app.director.ending && app.director.t < target - 0.015) {
          app.step(Math.min(1 / 30, target - app.director.t));
          app.director.sight?.lookAhead?.(app.director, app.director.ev); // a step is two frames long: see scanFilmInPage
          if (performance.now() - slice > 40) {
            await new Promise(resolve => setTimeout(resolve, 0));
            slice = performance.now();
          }
        }
        app.draw();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      },
      { debug: driver.contract, target: item.t },
    );
    const file = `lens-${String(i + 1).padStart(2, '0')}-${slugify(item.film)}-${item.t.toFixed(1)}.jpg`;
    const buf = await page.screenshot({ path: path.join(driver.OUT, file), type: 'jpeg', quality: 84 });
    tiles.push({ image: buf.toString('base64'), label: item.label || `${item.film} ${item.t.toFixed(1)} s` });
    await page.evaluate(d => {
      window[d].state.measuring = false;
      window[d].endScene();
    }, driver.contract);
    await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, driver.contract, { timeout: 60000 });
  }
  const sheetPath = path.join(driver.OUT, sheet);
  if (tiles.length)
    await writeContactSheet(browser, tiles, sheetPath, { columns, cellWidth: 480, cellHeight: 270, labelHeight: 26, pad: 6 });
  await driver.closeBrowser(browser, 8000);
  console.log(`lens-stills: ${tiles.length} stills -> ${sheetPath}`);
  return { sheetPath, tiles: tiles.length };
}

/**
 * Scans, or with `--stills=` takes the stills it names; with `--beside` first the same on a second build, by the same finder in the same turn,
 * into the folder `beside`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv The words.
 * @param {(scene: object) => string} [options.routeFor] Maps a scene to the address it is raised from.
 * @param {string} [options.base2] The second build's address.
 */
async function runLensLook(driver, { argv, routeFor, base2 }) {
  const { stills, sheet, quality, hide } = parseLensScanArgs(argv),
    look = on =>
      stills ? runLensStills(on, { items: JSON.parse(stills), routeFor, sheet, quality, hide }) : runLensScan(on, { argv, routeFor });
  if (argv.includes('--beside')) {
    if (!base2) throw new Error(`--beside needs a second build, in ${driver.env}_BASE2`);
    await look({
      ...driver,
      BASE: base2,
      OUT: path.join(driver.OUT, 'beside'),
      routeUrl: (address, options) => driver.routeUrl(address, { base: base2, ...options }),
    });
  }
  return look(driver);
}

module.exports = { formatLensMarkdown, lensPageScript, parseLensScanArgs, runLensLook, runLensScan, runLensStills, scanFilmInPage };
