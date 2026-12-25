// Memory audits: Web Worker heap polling (`runWorkerMemory`), live typed-array allocation tracking (`runHeldArrays`),
// multi-run collected heap checks (`runHeapRuns`), and CDP sampling heap attribution (`runHeapWho`).
'use strict';

const MB = bytes => (bytes / 1048576).toFixed(1);

/**
 * Aggregates a CDP `HeapProfiler.getSamplingProfile` tree by function and two callers above it, sorted largest first.
 *
 * @param {object} profile Sampling profile from `HeapProfiler.getSamplingProfile`.
 * @returns {Array<[string, number]>}
 */
function summarizeSamplingProfile(profile) {
  const byFn = new Map();
  const walk = (node, chain) => {
    const f = node.callFrame,
      name = `${f.functionName || '(anonymous)'} ${(f.url || '').split('/').pop()}:${f.lineNumber + 1}`,
      here = [name, ...chain].slice(0, 3);
    if (node.selfSize) {
      const key = here.join('  <  ');
      byFn.set(key, (byFn.get(key) || 0) + node.selfSize);
    }
    for (const c of node.children || []) walk(c, here);
  };
  if (profile?.head) walk(profile.head, []);
  return [...byFn].sort((a, b) => b[1] - a[1]);
}

/**
 * Polls every Web Worker's heap and backing store over the Chrome DevTools WebSocket protocol during startup and
 * after entry.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {string} [options.quality='high']
 */
async function runWorkerMemory(driver, { address = '', quality = 'high' } = {}) {
  const port = 9300 + Math.floor(Math.random() * 600);
  const browser = await driver.chromium.launch({
    executablePath: driver.shell,
    ...driver.GPU,
    args: [...driver.GPU.args, `--remote-debugging-port=${port}`],
  });
  const ctx = await browser.newContext({ viewport: { width: 1728, height: 1117 } });
  await driver.applyStorage(ctx, { quality });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  const { webSocketDebuggerUrl } = await (await fetch(`http://localhost:${port}/json/version`)).json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const waiting = new Map(),
    workers = new Map();
  const send = (method, params = {}, sessionId) =>
    new Promise(keep => {
      const n = ++id;
      waiting.set(n, keep);
      ws.send(JSON.stringify({ id: n, method, params, sessionId }));
    });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m.result || m.error);
      waiting.delete(m.id);
    }
    if (m.method === 'Target.attachedToTarget') {
      const { sessionId, targetInfo } = m.params;
      if (targetInfo.type === 'worker') workers.set(sessionId, { url: targetInfo.url, most: 0, at: [] });
      send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, sessionId);
      send('Runtime.runIfWaitingForDebugger', {}, sessionId);
    }
    if (m.method === 'Target.detachedFromTarget') {
      const w = workers.get(m.params.sessionId);
      if (w) w.gone = true;
    }
  };
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  const t0 = Date.now();
  let sumMost = 0,
    entered = 0;
  const poll = setInterval(async () => {
    let sum = 0;
    await Promise.all(
      [...workers].map(async ([sid, w]) => {
        if (w.gone) return;
        const u = await send('Runtime.getHeapUsage', {}, sid);
        if (!u || u.code) return;
        const held = (u.usedSize || 0) + (u.backingStorageSize || 0);
        w.most = Math.max(w.most, held);
        w.last = held;
        w.at.push([Date.now() - t0, held]);
        sum += held;
      }),
    );
    sumMost = Math.max(sumMost, sum);
  }, 100);
  await driver.enter(page, driver.routeUrl(address));
  entered = Date.now() - t0;
  await page.waitForTimeout(1500);
  const after = [];
  for (const [sid, w] of workers) {
    if (w.gone) {
      after.push(0);
      continue;
    }
    await send('HeapProfiler.collectGarbage', {}, sid);
    const u = await send('Runtime.getHeapUsage', {}, sid);
    after.push(u && !u.code ? (u.usedSize || 0) + (u.backingStorageSize || 0) : 0);
  }
  await page.waitForTimeout(5000);
  clearInterval(poll);
  console.log('world entered at', entered, 'ms; workers seen', workers.size);
  let i = 0;
  for (const w of workers.values()) {
    const late = w.at.filter(([t]) => t > entered - 3000).map(([, b]) => MB(b));
    console.log(
      `worker ${i}: most ${MB(w.most)} MB, 1.5 s after entering, collected: ${MB(after[i])} MB${w.gone ? ' (let go since)' : ''}; last 3 s before entering on: ${late.slice(0, 12).join(' ')}`,
    );
    i++;
  }
  console.log('all workers at once, most:', MB(sumMost), 'MB');
  ws.close();
  await browser.close();
}

/**
 * Tracks every >= 64 KB typed array constructed on the page and reports those still live after GC, grouped by
 * allocation stack.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {number} [options.seconds=3]
 * @param {string} [options.defaultLabel='default land']
 */
async function runHeldArrays(driver, { address = '', seconds = 3, defaultLabel = 'default land' } = {}) {
  const browser = await driver.chromium.launch({
    executablePath: driver.shell,
    ...driver.GPU,
    args: [...driver.GPU.args, '--js-flags=--expose-gc'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e =>
    console.log('PAGE ERROR', e.message.slice(0, 300), (e.stack || '').split('\n').slice(1, 4).join(' | ').slice(0, 400)),
  );
  page.on('console', m => /error|warning/.test(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
  await page.addInitScript(() => {
    const live = (window.__live = new Map()),
      gone = new FinalizationRegistry(key => live.delete(key));
    let next = 0;
    for (const name of [
      'Float32Array',
      'Float64Array',
      'Uint32Array',
      'Int32Array',
      'Uint16Array',
      'Int16Array',
      'Uint8Array',
      'Int8Array',
      'Uint8ClampedArray',
    ]) {
      const Kind = window[name];
      const Noted = (window[name] = new Proxy(Kind, {
        construct(target, args, newTarget) {
          const array = Reflect.construct(target, args, newTarget);
          if (!(args[0] instanceof ArrayBuffer) && array.byteLength >= 65536) {
            const key = ++next,
              makers = new Error().stack
                .split('\n')
                .slice(2, 14)
                .map(line =>
                  line
                    .trim()
                    .replace(/^at /, '')
                    .replace(/\s*\(?https?:\/\/[^)]*\/([^/?):]+)[^)]*\)?/, ' $1')
                    .replace(/^new /, '')
                    .replace(/ part-\w+\.js| main\.js| \(<anonymous>\)/, ''),
                )
                .filter(
                  f =>
                    !/^(TypedArray\.slice|filled|GB\.parts|GB\.build|Object\.mesh|GB\.mesh|Array\.map|Array\.forEach|kitStatic|async |boot$|Module\.|Array\.<anonymous>)/.test(
                      f,
                    ) && f,
                )
                .slice(0, 4)
                .join(' < ');
            live.set(key, { bytes: array.byteLength, makers });
            gone.register(array.buffer, key);
          }
          return array;
        },
      }));
      Kind.prototype.constructor = Noted;
    }
  });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(driver.routeUrl(address));
  await page
    .waitForFunction(() => !document.getElementById('t-enter')?.hidden || document.body.classList.contains('crossing'), null, {
      timeout: 30000,
    })
    .catch(async () => {
      console.log('STUCK', await page.evaluate(() => document.body.innerText.slice(0, 200)));
      process.exit(1);
    });
  await page.evaluate(() => document.getElementById('start').click());
  await page.waitForFunction(d => window[d]?.state?.mode === 'play', driver.contract, { timeout: 180000 });
  await page.waitForTimeout(+seconds * 1000);
  for (let i = 0; i < 3; i++) {
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(400);
  }
  const heap = await cdp.send('Runtime.getHeapUsage');
  const rows = await page.evaluate(() => {
    const by = new Map();
    for (const { bytes, makers } of window.__live.values()) by.set(makers, (by.get(makers) || 0) + bytes);
    return [...by].sort((a, b) => b[1] - a[1]);
  });
  const padMB = n => (n / 1048576).toFixed(1).padStart(7);
  const made = rows.reduce((sum, row) => sum + row[1], 0);
  const quality = await page.evaluate(d => window[d].state.quality, driver.contract);
  console.log(
    'objects' +
      padMB(heap.usedSize) +
      ' MB   backing stores' +
      padMB(heap.backingStorageSize || 0) +
      " MB   of which made by the page's script and still held" +
      padMB(made) +
      ' MB   (' +
      (address || defaultLabel) +
      ', ' +
      quality +
      ')',
  );
  for (const [makers, bytes] of rows.slice(0, 46)) console.log(padMB(bytes), makers.slice(0, 190));
  await browser.close();
}

/**
 * Measures collected JS heap sizes at specified seconds after entry across multiple fresh browser contexts.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {number} [options.runs=4]
 * @param {number[]} [options.seconds=[5, 15]]
 */
async function runHeapRuns(driver, { address = '', runs = 4, seconds = [5, 15] } = {}) {
  driver.longRun(3600);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  for (let r = 0; r < +runs; r++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await driver.applyStorage(page, { quality: 'high', muted: '1' });
    const cdp = await context.newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await driver.enter(page, driver.routeUrl(address));
    const entered = Date.now(),
      line = [];
    for (const s of seconds) {
      await page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - entered)));
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize } = await cdp.send('Runtime.getHeapUsage');
      const typed = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1));
      line.push(`${s}s: ${MB(usedSize)} MB (js heap ${typed})`);
    }
    console.log(
      `run ${r + 1}:`,
      line.join('  '),
      'ready',
      await page.evaluate(d => {
        const app = window[d];
        return [
          app.loadTimes.ready,
          document.querySelector('#where, .whereabouts, #region')?.textContent?.trim() ?? '',
          Math.round(app.player?.x ?? 0),
          Math.round(app.player?.z ?? 0),
        ];
      }, driver.contract),
    );
    await context.close();
  }
  await driver.closeBrowser(browser);
}

/**
 * Samples heap allocations during startup and prints the functions whose objects remain live after GC.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {number} [options.waitSeconds=8]
 * @param {number} [options.top=25]
 */
async function runHeapWho(driver, { address = '', waitSeconds = 8, top = 25 } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await driver.applyStorage(page, { quality: 'high', muted: '1' });
  const cdp = await context.newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384 });
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(+waitSeconds * 1000);
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const { profile } = await cdp.send('HeapProfiler.getSamplingProfile');
  const ranked = summarizeSamplingProfile(profile);
  console.log(`heap after collection: ${MB(usedSize)} MB`);
  for (const [k, v] of ranked.slice(0, +top)) console.log(`${(v / 1048576).toFixed(2).padStart(7)} MB  ${k}`);
  await context.close();
  await driver.closeBrowser(browser);
  return ranked;
}

module.exports = {
  runHeapRuns,
  runHeapWho,
  runHeldArrays,
  runWorkerMemory,
  summarizeSamplingProfile,
};
