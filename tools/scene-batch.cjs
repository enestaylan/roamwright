// Multi-scene visual and diagnostic batch runner built on a Roamwright page driver.
// Plays requested scenes at explicit or default percentage beats, saves per-beat stills, optionally composes
// a labelled contact sheet, and prints per-scene FPS, script time, active cast count, and log problems.
'use strict';
const fs = require('fs');
const path = require('path');
const { phoneContextOptions } = require('./stills.cjs');
const {
  parseSceneSpec,
  readyPageForSceneInPage,
  releaseLoopInPage,
  routeForScene,
  seekSceneInPage,
  startSceneInPage,
  waitSceneReady,
} = require('./scene-run.cjs');

/**
 * Parses CLI flags and scene specs for `runSceneBatch`.
 *
 * @param {string[]} argv Raw CLI arguments.
 * @returns {{ phone: boolean, upright: boolean, showHud: boolean, fastSeek: boolean, saveStillsFlag: boolean,
 *   makeSheet: boolean, sheetName: string, specs: string[] }}
 */
function parseSceneBatchArgs(argv) {
  const flags = new Set(argv.filter(a => a.startsWith('--')));
  const sheetFlag = argv.find(a => a === '--sheet' || a.startsWith('--sheet='));
  const sheetName =
    sheetFlag && sheetFlag.includes('=') ? path.basename(sheetFlag.slice('--sheet='.length)).replace(/(?<!\.jpg)$/, '.jpg') : 'sheet.jpg';
  const specs = argv.filter(a => !a.startsWith('--'));
  const upright = flags.has('--upright');
  return {
    phone: flags.has('--phone') || upright,
    upright,
    showHud: flags.has('--hud'),
    fastSeek: flags.has('--fast'),
    saveStillsFlag: flags.has('--stills'),
    makeSheet: Boolean(sheetFlag),
    sheetName,
    specs,
  };
}

/**
 * Computes default beat timestamps when a scene spec does not supply explicit seconds.
 *
 * @param {number} dur Scene duration in seconds.
 * @returns {number[]}
 */
function defaultBatchBeats(dur) {
  return [Number((dur * 0.28).toFixed(1)), Number((dur * 0.68).toFixed(1))];
}

/**
 * Plays a list of scene specs, saves stills / optional contact sheet, and logs per-scene telemetry.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv Raw CLI arguments.
 * @param {Function} [options.routeFor] Maps `{ id, space, group }` to a starting route string.
 * @param {string} [options.quality='high']
 * @returns {Promise<boolean>} True if no page/console/prepare errors occurred.
 */
async function runSceneBatch(driver, { argv = [], routeFor, quality = 'high' } = {}) {
  const { phone, upright, showHud, fastSeek, saveStillsFlag, makeSheet, sheetName, specs } = parseSceneBatchArgs(argv);
  if (!specs.length) {
    throw new Error(
      'usage: node scene-batch.cjs [--fast] [--sheet[=name.jpg]] [--stills] [--phone | --upright | --hud] <sceneId[:t1,t2,...]> [...]',
    );
  }

  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const contextOptions = phone ? phoneContextOptions({ upright, deviceScaleFactor: 2 }) : { viewport: { width: 1280, height: 720 } };
  const ctx = await browser.newContext(contextOptions);
  await driver.applyStorage(ctx, { quality });
  const page = await ctx.newPage();
  const errs = [];
  const captured = [];
  page.on('pageerror', e => errs.push('PAGE ' + e.message.slice(0, 240)));
  page.on('console', m => m.type() === 'error' && errs.push('CONSOLE ' + m.text().slice(0, 240)));

  let bootDone = false;
  let currentRoute = null;

  async function openRoute(route) {
    await driver.enter(page, driver.routeUrl(route), { titledMs: 180000 });
    await page.waitForTimeout(1600);
    currentRoute = route;
    bootDone = true;
  }

  await openRoute('');
  const catalog = await page.evaluate(
    d =>
      Object.fromEntries(window[d].scenes.map(e => [e.id, { id: e.id, space: e.space, dur: e.duration, title: e.label, group: e.group }])),
    driver.contract,
  );

  for (const spec of specs) {
    if (driver.yieldIfGate && (await driver.yieldIfGate({ page })).yielded) {
      bootDone = false;
      currentRoute = null;
    }
    const { id, times } = parseSceneSpec(spec);
    const meta = catalog[id];
    if (!meta) throw new Error(`Unknown event id '${id}'`);
    const route = routeForScene(meta, routeFor);
    if (!bootDone || route !== currentRoute) await openRoute(route);

    const beats = times ?? defaultBatchBeats(meta.dur);
    const saveStills = Boolean(times) || saveStillsFlag || makeSheet;

    await page.evaluate(readyPageForSceneInPage, { debug: driver.contract, keepHud: showHud });
    await page.evaluate(startSceneInPage, { debug: driver.contract, id });

    const started = await waitSceneReady(page, driver.contract, 120000);
    if (!started) {
      const problems = await page.evaluate(d => window[d].log().filter(entry => entry.kind !== 'note'), driver.contract);
      console.log(id, JSON.stringify({ error: 'failed to prepare scene', problems }));
      errs.push(`SCENE ${id} failed to prepare`);
      continue;
    }

    for (const t of beats) {
      if (fastSeek) {
        await page.evaluate(seekSceneInPage, { debug: driver.contract, targetSeconds: t, clearPerfLog: true });
      }
      await page.waitForFunction(
        ([d, s]) => !window[d].director.ev || window[d].director.ending || window[d].director.t >= s,
        [driver.contract, t],
        { timeout: 180000 },
      );
      if (saveStills) {
        const suffix = phone ? (upright ? '-tall' : '-phone') : '';
        const tag = String(t).replace('.', '_');
        const outPath = `${driver.OUT}/${id}-${tag}${suffix}.jpg`;
        const beatFps = await page.evaluate(d => {
          const app = window[d];
          const fps = Number(app.frameStats.fps.toFixed(0));
          app.state.measuring = true;
          return fps;
        }, driver.contract);
        try {
          await page.screenshot({ path: outPath, type: 'jpeg', quality: 80 });
        } finally {
          await page.evaluate(releaseLoopInPage, { debug: driver.contract });
        }
        captured.push({ label: `${id} @ ${t}s (${beatFps} fps)`, path: outPath });
      }
    }

    const report = await page.evaluate(d => {
      const app = window[d];
      const ev = app.director.ev;
      const activeCast = ev ? Object.keys(ev.cast || {}).filter(k => app.actors[k]?.active).length : 0;
      return {
        fps: Number(app.frameStats.fps.toFixed(1)),
        scriptMs: Number(app.frameStats.scriptMs.toFixed(2)),
        activeCast,
        problems: app.log().filter(entry => entry.kind !== 'note'),
      };
    }, driver.contract);
    console.log(id, JSON.stringify(report));

    await page.evaluate(d => window[d].endScene(), driver.contract);
    await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, driver.contract, { timeout: 60000 });
    await page.waitForTimeout(300);
  }

  if (makeSheet && captured.length > 0) {
    const sheetPage = await ctx.newPage({ viewport: { width: 1480, height: 900 } });
    const items = captured.map(item => ({
      label: item.label,
      dataUrl: 'data:image/jpeg;base64,' + fs.readFileSync(item.path).toString('base64'),
    }));
    const cols = 3,
      cellW = 480,
      cellH = phone && upright ? 640 : 270,
      labelH = 28,
      pad = 10,
      rows = Math.ceil(items.length / cols),
      width = pad + cols * (cellW + pad),
      height = pad + rows * (cellH + labelH + pad);
    const sheetDataBase64 = await sheetPage.evaluate(
      async ({ list, colsCount, cw, ch, lh, p, w, h }) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const g = canvas.getContext('2d');
        g.fillStyle = '#0f1216';
        g.fillRect(0, 0, w, h);
        g.font = '600 15px system-ui, -apple-system, sans-serif';
        g.textBaseline = 'middle';
        for (let i = 0; i < list.length; i++) {
          const col = i % colsCount,
            row = Math.floor(i / colsCount),
            x = p + col * (cw + p),
            y = p + row * (ch + lh + p);
          const img = new Image();
          img.src = list[i].dataUrl;
          await img.decode();
          g.drawImage(img, x, y, cw, ch);
          g.fillStyle = '#1b2028';
          g.fillRect(x, y + ch, cw, lh);
          g.fillStyle = '#e6edf3';
          g.fillText(list[i].label, x + 8, y + ch + lh / 2);
        }
        return canvas.toDataURL('image/jpeg', 0.84).split(',')[1];
      },
      { list: items, colsCount: cols, cw: cellW, ch: cellH, lh: labelH, p: pad, w: width, h: height },
    );
    fs.writeFileSync(`${driver.OUT}/${sheetName}`, Buffer.from(sheetDataBase64, 'base64'));
    await sheetPage.close();
  }

  if (errs.length) console.error('ERRORS:\n' + errs.join('\n'));
  await driver.closeBrowser(browser, 5000);
  return errs.length === 0;
}

module.exports = { parseSceneBatchArgs, defaultBatchBeats, runSceneBatch };
