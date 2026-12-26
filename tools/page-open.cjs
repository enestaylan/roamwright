// Page-open timing (`runPageOpen`): how long an address of a page (a panel such as a map, a list of events or an article)
// takes from being opened to the page drawn, cold and warm, with what of a land was built on the way and the heap after
// collection. `pageOpenScript` gives the same watch as a script to put before the page on a phone (ios-sim.sh).
'use strict';
const fs = require('fs'),
  path = require('path');

/** How long the heap is left to settle after the page is drawn before it is collected and read. */
const SETTLE_MS = 1000;

/**
 * In the page, before its own scripts: watch every frame for the first element matching `selector` that is shown, then
 * take the time at the frame after it (the page drawn). Leaves the result on `window.__pageOpen` and, when
 * `reportAddress` is given, posts it there once the heap has settled.
 *
 * @param {object} options
 * @param {string} options.selector CSS selector of the page's panels.
 * @param {string} [options.debugName] The page's debug contract global; its `loadTimes` and `state.mode` are read.
 * @param {string} [options.reportAddress] Where to post the result (a phone has no other way back).
 * @param {number} [options.settleMs=1000]
 */
function watchPageOpen({ selector, debugName = '', reportAddress = '', settleMs = 1000 }) {
  const shownPanel = () => [...document.querySelectorAll(selector)].find(el => !el.hidden && el.getClientRects().length);
  const read = (panel, shown, drawn) => {
    const app = debugName ? window[debugName] : null,
      memory = performance.memory;
    return {
      panel: panel.id || panel.className,
      shown: Math.round(shown),
      drawn: Math.round(drawn),
      mode: app?.state?.mode ?? '',
      landSteps: (app?.loadTimes || []).map(step => step[0] + ' ' + step[1]),
      marks: performance.getEntriesByType('mark').length + performance.getEntriesByType('measure').length,
      jsHeap: memory ? memory.usedJSHeapSize : 0,
    };
  };
  const watch = () => {
    const panel = shownPanel();
    if (!panel) return requestAnimationFrame(watch);
    const shown = performance.now();
    requestAnimationFrame(() => {
      window.__pageOpen = read(panel, shown, performance.now());
      if (reportAddress)
        setTimeout(() => {
          const result = { ...window.__pageOpen, settledJsHeap: performance.memory ? performance.memory.usedJSHeapSize : 0 };
          fetch(reportAddress, { method: 'POST', body: JSON.stringify(result) });
        }, settleMs);
    });
  };
  requestAnimationFrame(watch);
}

/**
 * The watch as a script file's text, for a runner that puts a file before the page (ios-sim.sh `SIM_INIT_SCRIPT`).
 *
 * @param {object} options The options of `watchPageOpen`; `reportAddress` defaults to the simulator server's.
 * @returns {string}
 */
function pageOpenScript(options) {
  return `(${watchPageOpen.toString()})(${JSON.stringify({ reportAddress: '/__roamwright-report', ...options })});\n`;
}

/**
 * One printed line of a page's opening: when it was drawn, what of a land was built before it, and the heap.
 *
 * @param {string} label Build, address and visit (cold or warm).
 * @param {object} result `window.__pageOpen`, with `heap` from `Runtime.getHeapUsage` after collection when known.
 * @returns {string}
 */
function pageOpenLine(label, result) {
  const megabytes = bytes => (bytes / 1048576).toFixed(1);
  const heap = result.heap
    ? `heap ${megabytes(result.heap.usedSize)} MB + embedder ${megabytes(result.heap.embedderHeapUsedSize || 0)} MB + backing ${megabytes(result.heap.backingStorageSize || 0)} MB`
    : `js heap ${megabytes(result.settledJsHeap || result.jsHeap || 0)} MB`;
  return [
    label.padEnd(34),
    'drawn',
    String(result.drawn).padStart(6),
    'ms (shown',
    String(result.shown).padStart(6) + ')',
    result.panel,
    'mode',
    result.mode || '-',
    'land steps',
    String(result.landSteps.length).padStart(2),
    'marks',
    String(result.marks).padStart(3),
    heap,
  ].join(' ');
}

/**
 * Opens each address cold (a new browser context, nothing cached) and warm (the same context reloaded) on this build and
 * on a second, prints a line for each with `pageOpenLine` and writes them all to `page-open-<time>.json` in `driver.OUT`.
 * Arguments: `<rounds> <address...> [--stills] [--phone | --width=1920]`; `--stills` keeps a still of each page as it was first drawn,
 * `--phone` opens them on a phone held sideways, `--width` in another window. `--phone-script <file>` writes the watch to that file instead, for
 * ios-sim.sh.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.base2=''] The comparison build's base address.
 * @param {string} options.selector CSS selector of the page's panels.
 * @param {{width:number,height:number,deviceScaleFactor:number}} [options.screen] The desk's 4K screen by default.
 */
async function runPageOpen(driver, { argv: words = [], base2 = '', selector, screen: asked }) {
  const script = words.indexOf('--phone-script');
  if (script >= 0) return fs.writeFileSync(words[script + 1], pageOpenScript({ selector, debugName: driver.contract }));
  const width = Number(words.find(word => word.startsWith('--width='))?.slice(8) || 1920),
    desk = { width, height: Math.round((width * 9) / 16), deviceScaleFactor: 2 },
    screen = words.includes('--phone') ? { width: 932, height: 430, deviceScaleFactor: 3 } : (asked ?? desk),
    argv = words.filter(word => word !== '--phone' && !word.startsWith('--width='));
  driver.longRun(3600);
  const stills = argv.includes('--stills'),
    args = argv.filter(word => word !== '--stills'),
    rounds = +args[0] || 3,
    addresses = args.slice(1),
    bases = [driver.BASE, base2].filter(Boolean),
    results = [];
  if (!addresses.length) throw new Error('page-open: name at least one address of a page');
  fs.mkdirSync(driver.OUT, { recursive: true });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  for (const address of addresses)
    for (let round = 0; round < rounds; round++)
      for (const base of bases) {
        const build = base === driver.BASE ? 'this' : 'other',
          { deviceScaleFactor, ...viewport } = screen,
          context = await browser.newContext({ viewport, deviceScaleFactor }),
          page = await context.newPage(),
          errors = [];
        page.on('pageerror', e => errors.push(e.message.slice(0, 160)));
        await context.addInitScript(watchPageOpen, { selector, debugName: driver.contract });
        const cdp = await context.newCDPSession(page);
        for (const visit of ['cold', 'warm']) {
          if (visit === 'cold') await page.goto(base + address + '?v=' + Date.now() + round);
          else await page.reload();
          await page.waitForFunction(() => window.__pageOpen, null, { timeout: 180000 });
          if (stills && round === 0) {
            const file = path.join(driver.OUT, `page-open-${address.replace(/[^A-Za-z0-9]+/g, '-')}-${build}-${visit}.jpg`);
            await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
          }
          await page.waitForTimeout(SETTLE_MS);
          await cdp.send('HeapProfiler.collectGarbage');
          await cdp.send('HeapProfiler.collectGarbage');
          const result = { ...(await page.evaluate(() => window.__pageOpen)), heap: await cdp.send('Runtime.getHeapUsage') };
          results.push({ build, address, visit, round: round + 1, ...result, errors });
          console.log(
            pageOpenLine(`${build} ${address} ${visit}`, result),
            errors.length ? 'ERRORS ' + JSON.stringify(errors.slice(0, 3)) : '',
          );
        }
        await context.close();
      }
  await browser.close();
  const file = path.join(driver.OUT, `page-open-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(results, null, 1));
  console.log(`written ${file}`);
  return results;
}

module.exports = { pageOpenLine, pageOpenScript, runPageOpen, watchPageOpen };
