// Photo-statistics look guard runner and YAML baseline comparison.
// Captures fixed cameras and scripted scene beats across a world's lands, measures in-browser photo statistics
// (roamwright/tools/look-stats.cjs), writes look.yaml and contact sheets, and checks threshold warnings and drift
// against a kept YAML baseline.
'use strict';
const fs = require('fs'),
  path = require('path');
const { parseYaml, stringifyYaml } = require('./yaml.cjs');
const { compareViewStats, evaluateThresholds, measureLookStatsSource } = require('./look-stats.cjs');
const { writeContactSheet } = require('./contact-sheet.cjs');
const { seekSceneInPage, waitSceneReady } = require('./scene-run.cjs');

/**
 * Filters a world's land/scene suites by optional land, substring, lands-only, or scenes-only selectors.
 *
 * @param {Array<object>} suites
 * @param {object} [options]
 * @param {string} [options.landFilter='']
 * @param {string} [options.onlyFilter='']
 * @param {boolean} [options.landsOnly=false]
 * @param {boolean} [options.scenesOnly=false]
 * @returns {Array<object>}
 */
function filterLookSuites(suites, { landFilter = '', onlyFilter = '', landsOnly = false, scenesOnly = false } = {}) {
  return suites
    .filter(suite => !landFilter || suite.land === landFilter)
    .map(suite => ({
      ...suite,
      views: scenesOnly ? [] : (suite.views || []).filter(v => !onlyFilter || v.id.includes(onlyFilter)),
      scenes: landsOnly
        ? []
        : (suite.scenes || [])
            .map(sc => ({
              ...sc,
              beats: (sc.beats || []).filter(b => !onlyFilter || b.id.includes(onlyFilter) || sc.eventId.includes(onlyFilter)),
            }))
            .filter(sc => sc.beats.length > 0),
    }))
    .filter(suite => suite.views.length > 0 || suite.scenes.length > 0);
}

/**
 * Formats the single-line photo-statistics caption drawn under a look-guard contact sheet tile.
 *
 * @param {string} id
 * @param {object} stats
 * @param {string[]} warnings
 * @returns {string}
 */
function formatLookCaption(id, stats, warnings) {
  const clipPct = (stats.clipped * 100).toFixed(1),
    crushPct = (stats.crushed * 100).toFixed(1),
    warnTag = warnings.length ? `  [WARN: ${warnings.join('; ')}]` : '';
  return `${id}  L:${stats.brightness.toFixed(2)} C:${stats.contrast.toFixed(2)} S:${stats.saturation.toFixed(2)} clip:${clipPct}% crush:${crushPct}% flat:${stats.bottomFlatness.toFixed(2)}${warnTag}`;
}

async function measureCanvasStats(page, canvasSelector) {
  const pngBuffer = await page.locator(canvasSelector).screenshot({ type: 'png' });
  const pngBase64 = pngBuffer.toString('base64');
  const stats = await page.evaluate(
    async ([b64, fnSrc]) => {
      const measure = (0, eval)('(' + fnSrc + ')');
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
      const canvas = new OffscreenCanvas(bmp.width, bmp.height),
        ctx = canvas.getContext('2d');
      ctx.drawImage(bmp, 0, 0);
      const { data } = ctx.getImageData(0, 0, bmp.width, bmp.height);
      return measure(data, bmp.width, bmp.height);
    },
    [pngBase64, measureLookStatsSource],
  );
  return { pngBase64, stats };
}

function recordMeasuredView(results, images, id, meta, pngBase64, stats) {
  const warnings = evaluateThresholds(stats);
  results[id] = { ...meta, ...stats };
  images[id] = {
    land: meta.land,
    dataUrl: 'data:image/png;base64,' + pngBase64,
    caption: formatLookCaption(id, stats, warnings),
    warned: warnings.length > 0,
  };
  console.log(
    (warnings.length ? 'WARN  ' : 'OK    ') +
      id.padEnd(24) +
      ` L=${stats.brightness.toFixed(3)} C=${stats.contrast.toFixed(3)} S=${stats.saturation.toFixed(3)} clip=${(stats.clipped * 100).toFixed(1)}% crush=${(stats.crushed * 100).toFixed(1)}% grn=${stats.greenHueSpread.toFixed(1)}d/${stats.greenLightSpread.toFixed(3)} tb=${stats.topBottomDelta.toFixed(3)} flat=${stats.bottomFlatness.toFixed(3)}` +
      (warnings.length ? `  [${warnings.join(', ')}]` : ''),
  );
}

async function captureSuiteOnBase(driver, browser, baseUrl, suites, { routePrefix = 'location/' } = {}) {
  const results = {},
    images = {},
    canvasId = driver.canvasSelector.replace(/^#/, '');
  let gpuName = '';

  for (const suite of suites) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await driver.applyStorage(context, { quality: 'high', 'quality-fit': 'high', muted: '1' });
    const page = await context.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 220)));

    const url = driver.routeUrl(routePrefix + suite.address, { base: baseUrl });
    await driver.enter(page, url, { titledMs: 180000 });
    await page.waitForTimeout(1800);

    if (!gpuName) {
      gpuName = await page.evaluate(d => {
        const gl = window[d].renderer.getContext(),
          ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      }, driver.contract);
    }

    await page.evaluate(
      ([d, cId]) => {
        for (const el of document.body.children) if (el.id !== cId) el.style.visibility = 'hidden';
        window[d].holdQuality(true);
        window[d].env.flow = false;
      },
      [driver.contract, canvasId],
    );

    for (const view of suite.views) {
      await page.evaluate(
        ({ d, setupCode, hour }) => {
          const app = window[d],
            places = Object.fromEntries(app.places.map(place => [place.id, place.at])),
            world = app.world,
            ground = (x, z) => app.space.ground(x, z);
          void places;
          void world;
          void ground;
          const spec = eval(setupCode);
          app.state.mode = 'play';
          app.placePlayer(spec.pos[0], spec.pos[2], 0);
          app.env.time = hour;
          app.state.mode = 'inspect';
          app.camera.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
          app.camera.lookAt(spec.look[0], spec.look[1], spec.look[2]);
        },
        { d: driver.contract, setupCode: view.setup, hour: view.hour },
      );

      await page.evaluate(async d => {
        const app = window[d],
          wait = ms => new Promise(r => setTimeout(r, ms));
        for (let i = 0; i < 24; i++) {
          await app.bench(3);
          await wait(75);
          if (i >= 8 && (!app.quarters || app.quarters.every(q => !q.job))) break;
        }
      }, driver.contract);
      if (await driver.clearView(page)) {
        await page.evaluate(d => window[d].bench(4), driver.contract);
      }
      await page.evaluate(d => {
        const app = window[d];
        app.state.measuring = true;
        app.draw();
        app.draw();
        app.state.measuring = false;
      }, driver.contract);

      const { pngBase64, stats } = await measureCanvasStats(page, driver.canvasSelector);
      recordMeasuredView(results, images, view.id, { kind: 'land', land: suite.land, hour: view.hour }, pngBase64, stats);
    }

    for (const sceneSpec of suite.scenes) {
      await page.evaluate(
        ([d, sceneId]) => {
          const app = window[d];
          app.state.mode = 'play';
          app.env.flow = true;
          app.startScene(sceneId);
        },
        [driver.contract, sceneSpec.eventId],
      );

      const started = await waitSceneReady(page, driver.contract, 120000);
      if (!started) {
        console.error(`look-guard: scene '${sceneSpec.eventId}' failed to start`);
        continue;
      }
      await page.evaluate(cId => {
        for (const el of document.body.children) if (el.id !== cId) el.style.visibility = 'hidden';
      }, canvasId);

      for (const beat of sceneSpec.beats) {
        await page.evaluate(seekSceneInPage, {
          debug: driver.contract,
          targetSeconds: beat.t,
          settleSeconds: 1.1,
          clearAllLog: true,
        });

        await page.waitForFunction(
          ([d, s]) => {
            const dir = window[d].director;
            return !dir.ev || dir.ending || dir.t >= s;
          },
          [driver.contract, beat.t],
          { timeout: 180000 },
        );
        await page.evaluate(d => {
          window[d].state.measuring = true;
        }, driver.contract);
        const { pngBase64, stats } = await measureCanvasStats(page, driver.canvasSelector);
        await page.evaluate(
          d =>
            new Promise(resolve =>
              requestAnimationFrame(() =>
                setTimeout(() => {
                  window[d].state.measuring = false;
                  resolve();
                }, 120),
              ),
            ),
          driver.contract,
        );
        const sceneHour = await page.evaluate(d => +window[d].env.time.toFixed(3), driver.contract);
        recordMeasuredView(
          results,
          images,
          beat.id,
          { kind: 'scene', land: suite.land, scene: sceneSpec.eventId, beat: beat.t, hour: sceneHour },
          pngBase64,
          stats,
        );
      }

      await page.evaluate(d => {
        if (window[d].director.ev) window[d].endScene();
      }, driver.contract);
      await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, driver.contract, { timeout: 60000 });
      await page.waitForTimeout(250);
    }

    await context.close();
  }

  return { gpu: gpuName, views: results, images };
}

/**
 * Runs the full look guard over a world's suites, writing `look.yaml` and contact sheets into `driver.OUT`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {Array<object>} options.suites Land/scene camera suites.
 * @param {string} [options.commit='']
 * @param {string} [options.landFilter='']
 * @param {string} [options.onlyFilter='']
 * @param {boolean} [options.landsOnly=false]
 * @param {boolean} [options.scenesOnly=false]
 * @param {string} [options.base2=''] Optional comparison build URL for side-by-side contact sheet.
 * @param {string} [options.routePrefix='location/']
 */
async function runLookGuard(
  driver,
  {
    suites: allSuites,
    commit = '',
    landFilter = '',
    onlyFilter = '',
    landsOnly = false,
    scenesOnly = false,
    base2 = '',
    routePrefix = 'location/',
  },
) {
  const suites = filterLookSuites(allSuites, { landFilter, onlyFilter, landsOnly, scenesOnly });
  if (!suites.length) {
    console.error('look-guard: no views or scenes matched filter');
    process.exit(2);
  }

  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  fs.mkdirSync(driver.OUT, { recursive: true });

  const current = await captureSuiteOnBase(driver, browser, driver.BASE, suites, { routePrefix });
  const record = {
    when: new Date().toISOString(),
    commit,
    gpu: current.gpu,
    views: current.views,
  };
  fs.writeFileSync(path.join(driver.OUT, 'look.yaml'), stringifyYaml(record));

  if (base2) {
    console.log('look-guard: capturing comparison build at', base2);
    const reference = await captureSuiteOnBase(driver, browser, base2, suites, { routePrefix });
    fs.writeFileSync(
      path.join(driver.OUT, 'look-ref.yaml'),
      stringifyYaml({ when: new Date().toISOString(), base: base2, gpu: reference.gpu, views: reference.views }),
    );
    const sideBySide = [];
    for (const id of Object.keys(current.images)) {
      if (reference.images[id]) {
        sideBySide.push({ ...reference.images[id], caption: 'REF ' + reference.images[id].caption });
      }
      sideBySide.push({ ...current.images[id], caption: 'NOW ' + current.images[id].caption });
    }
    const comparePath = path.join(driver.OUT, 'look-compare.jpg');
    await writeContactSheet(browser, sideBySide, comparePath, { columns: 2 });
    console.log('look-guard: wrote side-by-side A/B contact sheet', comparePath);
  }

  const allCells = Object.values(current.images);
  const sheetPath = path.join(driver.OUT, 'look-sheet.jpg');
  await writeContactSheet(browser, allCells, sheetPath, { columns: 2 });
  for (const suite of suites) {
    const ids = [...suite.views.map(v => v.id), ...suite.scenes.flatMap(sc => sc.beats.map(b => b.id))];
    const landCells = ids.map(id => current.images[id]).filter(Boolean);
    if (landCells.length) {
      await writeContactSheet(browser, landCells, path.join(driver.OUT, `look-${suite.land}.jpg`), { columns: 2 });
    }
  }
  console.log(`look-guard: measured ${allCells.length} views/scenes across ${suites.length} land(s); contact sheet: ${sheetPath}`);
  await driver.closeBrowser(browser);
}

/**
 * Compares a measured look YAML file against a baseline YAML file (or keeps it when `mode === 'keep'`).
 *
 * @param {object} options
 * @param {string} options.measuredPath
 * @param {string} options.baselinePath
 * @param {string} [options.mode=''] `''`, `'keep'`, or `'--strict'`.
 * @param {string} [options.updateCmd='look-guard.sh keep'] Command printed in baseline header and drift hint.
 * @returns {{ exitCode: number, thresholdWarnCount: number, driftCount: number, lines: string[] }}
 */
function compareLookFiles({ measuredPath, baselinePath, mode = '', updateCmd = 'look-guard.sh keep' }) {
  const now = parseYaml(fs.readFileSync(measuredPath, 'utf8'));
  const views = now.views || {};
  const viewIds = Object.keys(views);
  const lines = [];

  let thresholdWarnCount = 0;
  for (const id of viewIds) {
    const warnings = evaluateThresholds(views[id]);
    if (warnings.length) {
      thresholdWarnCount++;
      lines.push(`WARN   threshold  ${id.padEnd(24)} ${warnings.join(', ')}`);
    }
  }

  if (mode === 'keep' || !fs.existsSync(baselinePath)) {
    const existing = fs.existsSync(baselinePath) ? parseYaml(fs.readFileSync(baselinePath, 'utf8')) : { views: {} };
    const mergedViews = { ...(existing.views || {}), ...views };
    const saved = {
      when: now.when,
      commit: now.commit || existing.commit || '',
      gpu: now.gpu || existing.gpu || '',
      views: mergedViews,
    };
    fs.writeFileSync(
      baselinePath,
      `# Photo-statistics look baseline (updated via \`${updateCmd}\`; no reference photos committed)\n` + stringifyYaml(saved),
    );
    lines.push(
      `look-guard: baseline kept (${saved.commit || 'working tree'}, ${saved.when}): ${Object.keys(mergedViews).length} views (${thresholdWarnCount} threshold warning(s))`,
    );
    return { exitCode: 0, thresholdWarnCount, driftCount: 0, lines };
  }

  const base = parseYaml(fs.readFileSync(baselinePath, 'utf8'));
  const baseViews = base.views || {};
  let driftCount = 0;

  lines.push(`look-guard: ${now.commit || 'this build'} (${now.when}) vs baseline ${base.commit || '?'} (${base.when})`);
  for (const id of viewIds) {
    const cur = views[id],
      was = baseViews[id];
    if (!was) {
      lines.push(`NEW    ${id.padEnd(24)} L=${cur.brightness.toFixed(3)} C=${cur.contrast.toFixed(3)} S=${cur.saturation.toFixed(3)}`);
      continue;
    }
    const drifts = compareViewStats(cur, was);
    if (drifts.length) {
      driftCount++;
      const summary = drifts.map(d => `${d.metric} ${d.was}->${d.is} (${d.delta >= 0 ? '+' : ''}${d.delta})`).join('; ');
      lines.push(`DRIFT  ${id.padEnd(24)} ${summary}`);
    } else {
      lines.push(
        `       ${id.padEnd(24)} L ${was.brightness.toFixed(3)}->${cur.brightness.toFixed(3)}  C ${was.contrast.toFixed(3)}->${cur.contrast.toFixed(3)}  S ${was.saturation.toFixed(3)}->${cur.saturation.toFixed(3)}  flat ${was.bottomFlatness.toFixed(3)}->${cur.bottomFlatness.toFixed(3)}`,
      );
    }
  }

  lines.push(
    `look-guard: ${viewIds.length} views checked, ${thresholdWarnCount} threshold warning(s), ${driftCount} baseline drift(s)` +
      (driftCount ? ` (update with \`${updateCmd}\` when intentional)` : ''),
  );
  const exitCode = mode === '--strict' && (thresholdWarnCount > 0 || driftCount > 0) ? 1 : 0;
  return { exitCode, thresholdWarnCount, driftCount, lines };
}

module.exports = {
  captureSuiteOnBase,
  compareLookFiles,
  filterLookSuites,
  formatLookCaption,
  runLookGuard,
};
