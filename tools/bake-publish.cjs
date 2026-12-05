// Generic published-layout IndexedDB terrain-bake persistence check built on a Roamwright page driver:
// switches served build fixtures on a single origin for a visitor with an existing IndexedDB store,
// verifying that unrelated publishes reuse cached terrain bakes while terrain-changing builds rewrite them.
//
//   const { runBakePublishCheck } = require('roamwright/tools/bake-publish.cjs');
'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { createInterface } = require('node:readline');

/**
 * Resolves `scripts/serve.py` across an explicit override, the engine's own `scripts/serve.py`,
 * and a remote runner's `../serve/serve.py` layout.
 *
 * @param {object} [options]
 * @param {string} [options.serveScript] Explicit path to `serve.py`.
 * @param {string} [options.callerDir] Directory of the invoking wrapper script.
 * @returns {string}
 */
function resolveServeScript({ serveScript = '', callerDir = '' } = {}) {
  const candidates = [
    serveScript,
    path.resolve(__dirname, '../scripts/serve.py'),
    callerDir ? path.resolve(callerDir, '../serve/serve.py') : '',
  ].filter(Boolean);
  const found = candidates.find(p => fs.existsSync(p));
  if (!found) throw new Error('serve.py not found in: ' + candidates.join(', '));
  return found;
}

/**
 * Runs the multi-build IndexedDB terrain-bake persistence check against fixture directories.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv CLI arguments: `[root, rounds, oldA, oldB, newA, newB, newC]`.
 * @param {string} [options.baseDir=process.cwd()] Directory used to resolve relative `root`.
 * @param {string} [options.siteSubdir='world'] Subdirectory inside each fixture holding the published site.
 * @param {string} [options.address=''] Relative route address to visit on each build.
 * @param {string} options.expectedSpace Expected `window[debug].space.id` after loading `address`.
 * @param {string} [options.dbName] IndexedDB database name (default: `<storagePrefix>-kept`).
 * @param {string} [options.storeName='baked'] IndexedDB object store name for terrain bakes.
 * @param {Record<string, string>} [options.prefs] Initial prefixed localStorage preferences verified to survive publishes.
 * @param {string} [options.serveScript] Optional explicit path to `serve.py`.
 * @returns {Promise<void>}
 */
async function runBakePublishCheck(
  driver,
  {
    argv,
    baseDir = process.cwd(),
    siteSubdir = 'world',
    address = '',
    expectedSpace,
    dbName,
    storeName = 'baked',
    prefs = { quality: 'high', muted: '1' },
    serveScript = '',
  },
) {
  const { chromium, shell, GPU, contract: debug, storagePrefix, printLog } = driver;
  const [root, rounds, oldA, oldB, newA, newB, newC] = argv;
  if (!root || !rounds || !oldA || !oldB || !newA || !newB || !newC) {
    throw new Error('usage: bake-publish.cjs <fixture root> <rounds> <old-A> <old-B> <new-A> <new-B> <new-C>');
  }
  const databaseName = dbName || `${storagePrefix}-kept`;
  const prefEntries = Object.entries(prefs);
  const fixtures = path.resolve(baseDir, root);
  const serverRoot = fs.mkdtempSync(path.join(fixtures, 'run-'));
  const site = name => {
    const target = path.join(fixtures, name, siteSubdir);
    const build = JSON.parse(fs.readFileSync(path.join(target, 'version.json'))).build;
    const link = path.join(serverRoot, siteSubdir);
    fs.rmSync(link, { force: true });
    fs.symlinkSync(target, link);
    return build;
  };
  const serverScript = resolveServeScript({ serveScript, callerDir: baseDir });
  const server = spawn(
    'python3',
    [
      '-u',
      '-c',
      "import runpy,sys; api=runpy.run_path(sys.argv[1]); server=api['Server'](('127.0.0.1',0),api['Handler']); print(server.server_port); server.serve_forever()",
      serverScript,
    ],
    { cwd: serverRoot, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  let browser;
  try {
    const [line] = await Promise.race([
      once(createInterface({ input: server.stdout }), 'line'),
      once(server, 'exit').then(([code]) => {
        throw Error('Fixture server exited with code ' + code);
      }),
    ]);
    const base = 'http://localhost:' + Number(line) + '/' + siteSubdir + '/';
    browser = await chromium.launch({ executablePath: shell, ...GPU });
    let referenceGrid;
    for (let round = 0; round < Number(rounds); round++) {
      for (const [a, b, c] of [
        [oldA, oldB, null],
        [newA, newB, newC],
      ]) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
        await ctx.addInitScript(
          ({ prefix, items, store }) => {
            if (location.protocol !== 'http:') return;
            if (!sessionStorage.fixture) {
              sessionStorage.fixture = '1';
              for (const [k, v] of items) localStorage.setItem(prefix ? `${prefix}:${k}` : k, v);
            }
            window.gridReads = [];
            window.gridWrites = [];
            for (const [method, log] of [
              ['get', window.gridReads],
              ['put', window.gridWrites],
            ]) {
              const original = IDBObjectStore.prototype[method];
              IDBObjectStore.prototype[method] = function (...args) {
                if (this.name === store) log.push(args.at(-1));
                return original.apply(this, args);
              };
            }
          },
          { prefix: storagePrefix, items: prefEntries, store: storeName },
        );
        const page = await ctx.newPage();
        const faults = [];
        page.on('pageerror', e => faults.push(e.message));
        let visit = 0;
        for (const [build, step, expected] of [
          [a, 'cold', 'write'],
          [a, 'return', 'read'],
          [b, 'publish', c ? 'read' : 'write'],
          [c, 'terrain', 'write'],
        ]) {
          if (!build) continue;
          const hash = site(build);
          await page.goto(base + address + '?test=' + round + '-' + ++visit, { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(d => window[d]?.state.mode === 'play', debug, { timeout: 120000 });
          const result = await page.evaluate(
            ({ d, prefix, keys }) => ({
              ready: window[d].loadTimes.ready,
              reads: window.gridReads,
              writes: window.gridWrites,
              build: document.querySelector('script[type=module][src]').src.match(/app-([0-9a-f]+)/)[1],
              prefs: keys.map(k => localStorage.getItem(prefix ? `${prefix}:${k}` : k)),
              space: window[d].space.id,
            }),
            { d: debug, prefix: storagePrefix, keys: prefEntries.map(([k]) => k) },
          );
          console.log('BAKE', round, build, step, JSON.stringify(result));
          if (expectedSpace) assert.equal(result.space, expectedSpace);
          assert.equal(result.build, hash);
          assert.deepEqual(
            result.prefs,
            prefEntries.map(([, v]) => v),
          );
          assert.equal(result.reads.length, expected === 'read' ? 1 : 0);
          assert.equal(result.writes.length, expected === 'write' ? 1 : 0);
          if (round === 0) {
            const key = result.reads[0] ?? result.writes[0];
            const digests = await page.evaluate(
              async ([dbId, store, recordKey]) => {
                const request = indexedDB.open(dbId);
                const db = await new Promise((resolve, reject) => {
                  request.onsuccess = () => resolve(request.result);
                  request.onerror = () => reject(request.error);
                });
                try {
                  const read = db.transaction(store).objectStore(store).get(recordKey);
                  const arrays = await new Promise((resolve, reject) => {
                    read.onsuccess = () => resolve(read.result);
                    read.onerror = () => reject(read.error);
                  });
                  return Promise.all(
                    arrays.map(async array => {
                      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', array));
                      return Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
                    }),
                  );
                } finally {
                  db.close();
                }
              },
              [databaseName, storeName, key],
            );
            referenceGrid ??= digests;
            if (step === 'terrain') assert.notDeepEqual(digests, referenceGrid);
            else assert.deepEqual(digests, referenceGrid);
            console.log('verified', digests.length, 'array digests', build, step);
          }
          await printLog(page);
          await page.evaluate(d => window[d].clearLog(), debug);
          await page.goto('about:blank');
        }
        assert.deepEqual(faults, []);
        await ctx.close();
      }
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
    fs.rmSync(serverRoot, { recursive: true, force: true });
  }
}

module.exports = { resolveServeScript, runBakePublishCheck };
