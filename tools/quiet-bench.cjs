// Quiet-machine benchmark runner: measures first and repeat load times across lands, post-GC memory usage,
// GPU renderer identity, fixed-view perfTest rows, and opening-view stageTimes breakdowns.
'use strict';

const fs = require('node:fs');
const { summarizeSamplingProfile } = require('./memory-audit.cjs');

/**
 * Parses CLI arguments for `runQuietBench`.
 *
 * @param {string[]} [argv=[]] Raw CLI arguments (`[subpath]`).
 * @returns {{ subpath: string, quality: string, memoryOnly: boolean, visit: boolean, profile: boolean, snapshot: boolean, twice: boolean }}
 */
function parseQuietBenchArgs(argv = []) {
  const parsed = { subpath: '', quality: 'high', memoryOnly: false, visit: false, profile: false, snapshot: false, twice: false };
  for (const arg of argv) {
    if (arg === '--memory-only') parsed.memoryOnly = true;
    else if (arg === '--visit') parsed.visit = true;
    else if (arg === '--profile') parsed.profile = true;
    else if (arg === '--snapshot') parsed.snapshot = true;
    else if (arg === '--twice') parsed.twice = true;
    else if (arg.startsWith('--quality=')) parsed.quality = arg.slice('--quality='.length);
    else parsed.subpath = arg;
  }
  return parsed;
}

/**
 * Formats a single load-timing summary line.
 *
 * @param {string} label Display label for the route.
 * @param {string} visit `'first'` or `'later'`.
 * @param {{ steps: Array<[string, number]>, ready: number }} loadTimes
 * @returns {string}
 */
function formatLoadLine(label, visit, loadTimes) {
  const steps = loadTimes.steps || [];
  const afterBoot = steps.slice(1).reduce((a, b) => a + b[1], 0);
  const bootMs = steps[0] ? steps[0][1] : 0;
  return `load ${label} ${visit}: ready ${Math.round(loadTimes.ready)} ms, ${afterBoot} ms of steps after ${bootMs} ms; ${JSON.stringify(steps.map(x => x[1]))}`;
}

/**
 * Formats a post-GC memory usage summary line.
 *
 * @param {string} label Display label for the route.
 * @param {{ usedSize: number, embedderHeapUsedSize?: number, backingStorageSize?: number }} heap CDP heap usage.
 * @param {number|null} perfMem `performance.memory.usedJSHeapSize` in bytes.
 * @returns {string}
 */
function formatMemoryLine(label, heap, perfMem) {
  return `memory ${label}: heap ${(heap.usedSize / 1e6).toFixed(0)} MB (objects), embedder ${((heap.embedderHeapUsedSize || 0) / 1e6).toFixed(0)} MB, backing ${((heap.backingStorageSize || 0) / 1e6).toFixed(0)} MB, performance.memory ${((perfMem || 0) / 1e6).toFixed(0)} MB`;
}

/**
 * Formats a single fixed-view benchmark row from `perfTest()`.
 *
 * @param {{ ms: number, cpu: number, calls: number, tris: number, view: string }} row
 * @returns {string}
 */
function formatPerfRow(row) {
  return `${String(row.ms).padStart(6)} ms  cpu ${String(row.cpu).padStart(5)}  calls ${String(row.calls).padStart(4)}  tris ${String(row.tris).padStart(8)}  ${row.view}`;
}

/**
 * Reads `loadTimes` steps and `.ready` total from `window[debug]`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {{ steps: Array<[string, number]>, ready: number }}
 */
function readLoadTimesInPage({ debug }) {
  const lt = window[debug].loadTimes;
  return { steps: [...lt], ready: lt.ready };
}

/**
 * Reads `performance.memory.usedJSHeapSize` when available.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @returns {number|undefined}
 */
function readPerfMemoryInPage() {
  return performance.memory && performance.memory.usedJSHeapSize;
}

/**
 * Reads the unmasked WebGL renderer string from `window[debug].renderer`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {string|null}
 */
function readGpuRendererInPage({ debug }) {
  const gl = window[debug].renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
}

/**
 * Runs the world's `perfTest()` suite inside the page and returns serializable rows.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {Promise<{ size: string, quality: string, rows: Array<object> }>}
 */
async function runPerfTestInPage({ debug }) {
  const app = window[debug];
  const r = await app.perfTest();
  return { size: r.size, quality: app.state.quality, rows: r.map(x => ({ ...x })) };
}

/**
 * Freezes the opening view at `hour`, warms the GPU pipeline, and measures `stageTimes()`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, hour: number, warmupRounds: number }} arg
 * @returns {Promise<object>}
 */
async function measureOpeningPartsInPage({ debug, hour, warmupRounds }) {
  const app = window[debug];
  app.holdQuality(true);
  app.env.flow = false;
  app.env.time = hour;
  app.state.mode = 'inspect';
  for (let i = 0; i < warmupRounds; i++) {
    await app.bench(3);
    await new Promise(r => setTimeout(r, 80));
  }
  return app.stageTimes();
}

/**
 * Runs the full quiet-machine benchmark: first/repeat loads, post-GC heap/backing memory,
 * GPU renderer string, fixed-view `perfTest()`, and opening-view `stageTimes()`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`[subpath]`).
 * @param {Array<{ path: string, label?: string }>} [options.routes] Routes to measure first and repeat loads on.
 * @param {number} [options.openingHour=0.715] Time of day (`0..1`) for opening-view `stageTimes()`.
 * @param {number} [options.warmupRounds=25] Warm-up `bench(3)` rounds before `stageTimes()`.
 * @param {{ width: number, height: number }} [options.viewport]
 * @param {number} [options.dsf=2]
 * @returns {Promise<{ gpu: string|null, perfTest: object, openingParts: object }>}
 */
async function runQuietBench(
  driver,
  {
    argv = [],
    routes = [{ path: '', label: 'default' }],
    openingHour = 0.715,
    warmupRounds = 25,
    viewport = { width: 1728, height: 1117 },
    dsf = 2,
    stops = [],
  } = {},
) {
  const { subpath, quality, memoryOnly, visit } = parseQuietBenchArgs(argv);
  if (visit) return runVisitMemory(driver, { argv, stops, viewport, dsf });
  const base = driver.BASE + subpath;
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf });
  await driver.applyStorage(ctx, { quality, 'quality-fit': quality, muted: '1' });

  const open = async routePath => {
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    await driver.enter(page, base + routePath, { waitUntil: 'load', titledMs: 180000 });
    return page;
  };

  for (const route of routes) {
    const routePath = typeof route === 'string' ? route : route.path;
    const label = typeof route === 'string' ? route || 'default' : route.label || route.path || 'default';
    for (const visit of ['first', 'later']) {
      const page = await open(routePath);
      await page.waitForTimeout(1500);
      const lt = await page.evaluate(readLoadTimesInPage, { debug });
      console.log(formatLoadLine(label, visit, lt));
      if (visit === 'later') {
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('HeapProfiler.collectGarbage');
        const heap = await cdp.send('Runtime.getHeapUsage');
        const mem = await page.evaluate(readPerfMemoryInPage);
        console.log(formatMemoryLine(label, heap, mem));
        const figures = await page.evaluate(readVisitMemoryInPage, { debug });
        console.log(formatVisitMemoryLine(label, heap, figures));
      }
      await page.close();
    }
  }

  if (memoryOnly) {
    await browser.close();
    return { gpu: null, perfTest: null, openingParts: null };
  }

  const page = await open('');
  const gpu = await page.evaluate(readGpuRendererInPage, { debug });
  console.log('gpu', gpu);
  await page.waitForTimeout(2500);
  const perfTest = await page.evaluate(runPerfTestInPage, { debug });
  console.log('perfTest', perfTest.size, 'quality', perfTest.quality);
  for (const row of perfTest.rows) console.log(formatPerfRow(row));
  const openingParts = await page.evaluate(measureOpeningPartsInPage, { debug, hour: openingHour, warmupRounds });
  console.log('opening view parts', JSON.stringify(openingParts));
  await browser.close();
  return { gpu, perfTest, openingParts };
}

/**
 * Reads the page's HUD memory estimate and Three's live resource counts.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {object}
 */
function readVisitMemoryInPage({ debug }) {
  const app = window[debug];
  return {
    hud: app.memory(),
    performance: performance.memory && performance.memory.usedJSHeapSize,
    geometries: app.renderer.info.memory.geometries,
    textures: app.renderer.info.memory.textures,
  };
}

/**
 * Formats one post-collection visit memory sample without losing exact byte counts.
 *
 * @param {string} label Visit stage.
 * @param {object} heap CDP heap usage.
 * @param {object} figures Page memory estimate and resource counts.
 * @returns {string}
 */
function formatVisitMemoryLine(label, heap, figures) {
  return `memory visit ${label}: heap ${(heap.usedSize / 1e6).toFixed(1)} MB, backing ${((heap.backingStorageSize || 0) / 1e6).toFixed(1)} MB, performance.memory ${((figures.performance || 0) / 1e6).toFixed(1)} MB, HUD ${JSON.stringify(figures.hud)}, renderer geometries ${figures.geometries}, textures ${figures.textures}`;
}

/**
 * Measures memory after a collection at arrival and after each caller-supplied visit step.
 * A step is an async function receiving the Playwright page; world routes and actions stay in the world's wrapper.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`[subpath] [--quality=name]`).
 * @param {Array<{ label: string, run: (page: object) => Promise<void> }>} [options.stops=[]]
 * @param {{ width: number, height: number }} [options.viewport]
 * @param {number} [options.dsf=2]
 * @returns {Promise<Array<{ label: string, heap: object, figures: object }>>}
 */
async function runVisitMemory(driver, { argv = [], stops = [], viewport = { width: 1728, height: 1117 }, dsf = 2 } = {}) {
  const { subpath, quality, profile, snapshot, twice } = parseQuietBenchArgs(argv);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const context = await browser.newContext({ viewport, deviceScaleFactor: dsf });
    await driver.applyStorage(context, { quality, 'quality-fit': quality, muted: '1' });
    const page = await context.newPage();
    page.on('pageerror', error => console.log('PAGE ERROR', error.message.slice(0, 300)));
    await driver.enter(page, driver.BASE + subpath, { waitUntil: 'load', titledMs: 180000 });
    const cdp = await context.newCDPSession(page);
    const samples = [];
    const sample = async label => {
      await page.waitForTimeout(5000);
      await cdp.send('HeapProfiler.collectGarbage');
      const heap = await cdp.send('Runtime.getHeapUsage');
      const figures = await page.evaluate(readVisitMemoryInPage, { debug: driver.contract });
      console.log(formatVisitMemoryLine(label, heap, figures));
      samples.push({ label, heap, figures });
      if (profile && samples.length === (stops.length ? (twice ? stops.length + 1 : 2) : 1)) {
        await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384 });
      }
    };
    const takeSnapshot = async label => {
      const chunks = [];
      const keepChunk = ({ chunk }) => chunks.push(chunk);
      cdp.on('HeapProfiler.addHeapSnapshotChunk', keepChunk);
      await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
      // A second snapshot must not append its chunks to the first one's text.
      cdp.off('HeapProfiler.addHeapSnapshotChunk', keepChunk);
      const file = `${driver.OUT}/memory-visit-${label}.heapsnapshot`;
      fs.writeFileSync(file, chunks.join(''));
      console.log('heap snapshot', file);
    };
    await sample('arrival');
    for (let pass = 1; pass <= (twice ? 2 : 1); pass++)
      for (const stop of stops) {
        if (snapshot && twice && pass === 2 && stop === stops[0]) await takeSnapshot('first-pass');
        await stop.run(page);
        await sample(pass === 1 ? stop.label : `second pass: ${stop.label}`);
      }
    if (profile) {
      const { profile: allocations } = await cdp.send('HeapProfiler.stopSampling');
      const ranked = summarizeSamplingProfile(allocations);
      console.log('allocations still held after the first set:');
      for (const [maker, bytes] of ranked.slice(0, 25)) console.log(`${(bytes / 1048576).toFixed(2)} MB  ${maker}`);
    }
    if (snapshot) await takeSnapshot(twice ? 'second-pass' : 'memory-visit');
    return samples;
  } finally {
    await browser.close();
  }
}

module.exports = {
  formatLoadLine,
  formatMemoryLine,
  formatPerfRow,
  formatVisitMemoryLine,
  measureOpeningPartsInPage,
  parseQuietBenchArgs,
  readGpuRendererInPage,
  readVisitMemoryInPage,
  readLoadTimesInPage,
  readPerfMemoryInPage,
  runPerfTestInPage,
  runQuietBench,
  runVisitMemory,
};
