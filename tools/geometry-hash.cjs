// In-browser geometry and terrain-bake hashing runners built on a Roamwright page driver:
// ground height lattice readback (`runGroundHash`), crowd batch & standard hashing (`runCrowdHash`),
// skinned humanoid figure hashing (`runFigureHash`), and full cast & mount hashing (`runBeastHash`).
'use strict';
const crypto = require('crypto');
const files = require('fs');
const path = require('path');
const { startSceneInPage } = require('./scene-run.cjs');

/**
 * Parses CLI arguments for `runGroundHash`: `[address ...]`.
 *
 * @param {string[]} [argv=[]]
 * @param {object} [defaults]
 * @param {number} [defaults.points=385]
 * @returns {{ addresses: string[], points: number }}
 */
function parseGroundHashArgs(argv = [], { points = 385 } = {}) {
  const addresses = argv.length ? [...argv] : [''];
  return { addresses, points: +points || 385 };
}

/**
 * Parses CLI arguments for scene-based geometry hash runners: `<address> [sceneId] [second=4]`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ address: string, sceneId: string, at: number }}
 */
function parseHashSceneArgs(argv = []) {
  const [address = '', sceneId = '', at = '4'] = argv;
  return { address, sceneId, at: +at };
}

/**
 * Samples a `points x points` Float32 height lattice across the active space in `window[debug]`
 * and returns it base64-encoded along with space metadata.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, points: number, primarySpaceId?: string }} arg
 * @returns {{ id: string, half: number, pooled: number, data: string }}
 */
function sampleGroundLatticeInPage({ debug, points, primarySpaceId = 'world' }) {
  const app = window[debug];
  const space = app.space;
  const half = space.rim ?? space.bound;
  const ground = space.id === primarySpaceId && typeof app.terrainHeight === 'function' ? app.terrainHeight : space.ground;
  const heights = new Float32Array(points * points);
  for (let j = 0; j < points; j++)
    for (let i = 0; i < points; i++)
      heights[j * points + i] = ground(space.cx - half + (2 * half * i) / (points - 1), space.cz - half + (2 * half * j) / (points - 1));
  let text = '';
  const bytes = new Uint8Array(heights.buffer);
  for (let k = 0; k < bytes.length; k += 32768) text += String.fromCharCode(...bytes.subarray(k, k + 32768));
  return { id: space.id, half, pooled: navigator.hardwareConcurrency, data: btoa(text) };
}

/**
 * Reads back a land's baked height lattice from a browser with workers, writes `<OUT>/ground-<space>.f32`,
 * and prints its 24-hex SHA-256 digest.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Route addresses (`[address ...]`).
 * @param {number} [options.points=385] Lattice points per side.
 * @param {string} [options.primarySpaceId='world'] Space id that reads `terrainHeight` directly instead of `space.ground`.
 * @param {number} [options.settleMs=8000] Wait after entry before sampling.
 * @returns {Promise<Array<{ id: string, hash: string, half: number, file: string }>>}
 */
async function runGroundHash(driver, { argv = [], points = 385, primarySpaceId = 'world', settleMs = 8000 } = {}) {
  const { addresses, points: gridPoints } = parseGroundHashArgs(argv, { points });
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const results = [];
  for (const address of addresses) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await driver.applyStorage(ctx, { quality: 'low', muted: '1' });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    await driver.enter(page, driver.routeUrl(address));
    await page.waitForTimeout(settleMs);
    const read = await page.evaluate(sampleGroundLatticeInPage, { debug, points: gridPoints, primarySpaceId });
    const bytes = Buffer.from(read.data, 'base64');
    const file = path.join(driver.OUT, `ground-${read.id}.f32`);
    fs.writeFileSync(file, bytes);
    const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 24);
    console.log(hash, read.id, `${gridPoints} x ${gridPoints} over ${2 * read.half} m`, file);
    results.push({ id: read.id, hash, half: read.half, file });
    await ctx.close();
  }
  await browser.close();
  return results;
}

/**
 * Waits until the scene director reaches at least `at` seconds.
 * Passed to `page.waitForFunction`; must remain self-contained.
 *
 * @param {{ debug: string, at: number }} arg
 * @returns {boolean}
 */
function waitSceneReachInPage({ debug, at }) {
  const app = window[debug];
  return !!(app && app.director && app.director.ev && app.director.t >= at);
}

/**
 * Pauses the director, freezes moving troop members in place, and returns one active front member
 * per troop so the runner can visit each troop to trigger near crowd builds.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {Array<{ ax: number, az: number }>}
 */
function prepareCrowdHashInPage({ debug }) {
  const app = window[debug];
  app.director.paused = true;
  app.state.mode = 'inspect';
  const members = app.crowds.flatMap(c => c.list).filter(m => m.slotX !== undefined && m.move !== undefined);
  for (const m of members) {
    m.move = null;
    m.speed = 0;
  }
  return app.crowds
    .filter(c => c.list.length && c.list[0].slotX !== undefined)
    .map(c => c.list[0])
    .filter(g => g.home !== -1)
    .map(g => ({ ax: g.ax, az: g.az }));
}

/**
 * Places the inspect camera near a troop member so its near crowd batch is built.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, ax: number, az: number }} arg
 */
function focusCrowdTargetInPage({ debug, ax, az }) {
  const app = window[debug];
  const c = app.camera;
  const y = app.space.ground(ax, az);
  c.position.set(ax + 6, y + 3, az + 6);
  c.lookAt(ax, y + 1, az);
  c.updateMatrixWorld();
}

/**
 * FNV-1a hashes every crowd batch mesh and standard mesh in `window[debug].scene`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, meshPrefix?: string, standardMeshName?: string, skipAttributes?: string[] }} arg
 * @returns {Record<string, string>}
 */
function hashCrowdMeshesInPage({ debug, meshPrefix = 'Crowd ', standardMeshName = 'host-standards', skipAttributes = ['aCrowdRows'] }) {
  const app = window[debug],
    arrayOf = window.arrayOf ?? (attribute => attribute?.array);
  const out = {};
  const skip = new Set(skipAttributes);
  const hash = (h, a) => {
    if (!a) return h;
    const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619) >>> 0;
    return h;
  };
  app.scene.traverse(o => {
    if (!o.isMesh || !(o.name.startsWith(meshPrefix) || o.name === standardMeshName)) return;
    const g = o.geometry;
    let h = 2166136261,
      n = 0;
    for (const k of Object.keys(g.attributes).sort()) {
      if (skip.has(k)) continue;
      const a = arrayOf(g.attributes[k]);
      if (!a) {
        n = -1;
        break;
      }
      h = hash(h, a);
      n += a.length;
    }
    if (n < 0) {
      out[o.name + ' ' + Object.keys(out).length] = 'released, ' + (g.index ? g.index.count / 3 : 0) + ' tris';
      return;
    }
    h = hash(h, arrayOf(g.index));
    const key = o.name + (o.name === standardMeshName ? ' ' + Object.keys(out).filter(k => k.startsWith(standardMeshName)).length : '');
    out[key] = h.toString(16) + ' (' + n + (g.index ? ', ' + g.index.count / 3 + ' tris' : '') + ')';
  });
  return out;
}

/**
 * Keeps the numbers of every attribute the page lets go of once they stand on the card (`releaseArray`, geometry/meshes/geometry-view.js), and
 * gives `window.arrayOf(attribute)`: its numbers, held by the page or kept here, or null. The release notes on its attribute how many `bytes`
 * went to the card just before it drops them, and that is where they are taken. Passed to `addInitScript`; must remain self-contained.
 */
function keepArraysInPage() {
  const kept = new WeakMap(),
    keep = owner => ArrayBuffer.isView(owner.array) && kept.set(owner, owner.array);
  Object.defineProperty(Object.prototype, 'bytes', {
    configurable: true,
    get: () => undefined,
    set(first) {
      let bytes = first;
      const owner = this;
      keep(owner);
      Object.defineProperty(owner, 'bytes', {
        configurable: true,
        enumerable: true,
        get: () => bytes,
        set(next) {
          bytes = next;
          keep(owner);
        },
      });
    },
  });
  window.arrayOf = attribute => attribute?.array ?? kept.get(attribute?.data ?? attribute) ?? null;
}

/**
 * FNV-1a hashes every built humanoid actor's near and far skinned geometry (`position`, `skinIndex`, `skinWeight`).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, kind?: string }} arg
 * @returns {string[]}
 */
function hashFiguresInPage({ debug, kind = 'human' }) {
  const app = window[debug],
    arrayOf = window.arrayOf ?? (attribute => attribute.array);
  app.director.paused = true;
  const hash = geo => {
    let h = 2166136261,
      n = 0;
    const eat = array => {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      n += bytes.length;
      for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
    };
    for (const name of ['position', 'skinIndex', 'skinWeight']) {
      if (!geo.attributes[name]) continue;
      const array = arrayOf(geo.attributes[name]);
      if (!array) return `${name}-let-go`; // the hash of nothing would be alike for all
      eat(array);
    }
    return (h >>> 0).toString(16).padStart(8, '0') + ':' + n;
  };
  return Object.values(app.actors)
    .filter(a => a.built && a.kind === kind && a.hi?.skeleton && !a.primary)
    .map(a =>
      [
        a.id.padEnd(24),
        a.def.look.item || '-',
        'near',
        a.nearBuilt ? hash(a.hi.geometry) : 'not built',
        'far',
        hash(a.lo.geometry),
        'bones',
        a.hi.skeleton.bones.length,
        a.gripR ? 'bends' : 'stays',
        a.gripL ? 'both' : '',
      ].join(' '),
    )
    .sort();
}

/**
 * FNV-1a hashes every built actor's meshes (including mounts, loose, and beside horses).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {string[]}
 */
function hashBeastsInPage({ debug }) {
  const app = window[debug],
    arrayOf = window.arrayOf ?? (attribute => attribute.array);
  app.director.paused = true;
  const hash = geo => {
    let h = 2166136261,
      n = 0;
    const eat = array => {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      n += bytes.length;
      for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
    };
    for (const [name, attribute] of [
      ...['position', 'skinIndex', 'skinWeight', 'color'].map(key => [key, geo.attributes[key]]),
      ['index', geo.index],
    ]) {
      if (!attribute) continue;
      const array = arrayOf(attribute);
      if (!array) return `${name}-let-go`; // the hash of nothing would be alike for all
      eat(array);
    }
    return (h >>> 0).toString(16).padStart(8, '0') + ':' + n;
  };
  const meshesOf = a => {
    const seen = new Set(),
      out = [];
    const walk = root => root?.traverse?.(o => o.isMesh && o.geometry && !seen.has(o) && (seen.add(o), out.push(o)));
    walk(a.group);
    for (const horse of [a.mount, a.loose, a.beside]) walk(horse?.H?.mesh ?? horse?.mesh);
    return out;
  };
  return Object.values(app.actors)
    .filter(a => a.built && !a.primary)
    .map(a => [a.id.padEnd(24), String(a.kind).padEnd(9), a.mount ? 'mounted' : '-', ...meshesOf(a).map(m => hash(m.geometry))].join(' '))
    .sort();
}

async function openHashPage(driver, address) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  await driver.applyStorage(page, { quality: 'high', muted: '1' });
  await page.addInitScript(keepArraysInPage);
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
  await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
  await page.waitForTimeout(2500);
  return { browser, page };
}

/**
 * Hashes every crowd batch and standard geometry on a route (and optional scene beat).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<address> [sceneId] [second=4]`).
 * @param {string} [options.meshPrefix='Crowd ']
 * @param {string} [options.standardMeshName='host-standards']
 * @returns {Promise<Record<string, string>>}
 */
async function runCrowdHash(driver, { argv = [], meshPrefix = 'Crowd ', standardMeshName = 'host-standards' } = {}) {
  const { address, sceneId, at } = parseHashSceneArgs(argv);
  const debug = driver.contract;
  const { browser, page } = await openHashPage(driver, address);
  if (sceneId) {
    await page.evaluate(startSceneInPage, { debug, id: sceneId });
    await page.waitForFunction(waitSceneReachInPage, { debug, at }, { timeout: 120000 });
    const fronts = await page.evaluate(prepareCrowdHashInPage, { debug });
    for (const target of fronts) {
      await page.evaluate(focusCrowdTargetInPage, { debug, ax: target.ax, az: target.az });
      await page.waitForTimeout(1200);
    }
    console.log('troops seen', fronts.length);
  }
  await page.waitForTimeout(6000);
  const hashes = await page.evaluate(hashCrowdMeshesInPage, { debug, meshPrefix, standardMeshName });
  console.log(JSON.stringify(hashes, null, 1));
  await driver.closeBrowser(browser);
  return hashes;
}

/**
 * Plays a scene to `at` seconds and prints near/far skinned geometry hashes for every built humanoid actor.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<address> <sceneId> [second=4]`).
 * @param {string} [options.kind='human'] Actor kind filter.
 * @returns {Promise<string[]>}
 */
async function runFigureHash(driver, { argv = [], kind = 'human' } = {}) {
  const { address, sceneId, at } = parseHashSceneArgs(argv);
  const debug = driver.contract;
  const { browser, page } = await openHashPage(driver, address);
  await page.evaluate(startSceneInPage, { debug, id: sceneId });
  await page.waitForFunction(waitSceneReachInPage, { debug, at }, { timeout: 120000 });
  const lines = await page.evaluate(hashFiguresInPage, { debug, kind });
  for (const line of lines) console.log(line);
  await driver.closeBrowser(browser);
  return lines;
}

/**
 * Plays a scene to `at` seconds and prints geometry hashes for every built actor and mount mesh.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<address> <sceneId> [second=4]`).
 * @returns {Promise<string[]>}
 */
async function runBeastHash(driver, { argv = [] } = {}) {
  const { address, sceneId, at } = parseHashSceneArgs(argv);
  const debug = driver.contract;
  const { browser, page } = await openHashPage(driver, address);
  await page.evaluate(startSceneInPage, { debug, id: sceneId });
  await page.waitForFunction(waitSceneReachInPage, { debug, at }, { timeout: 120000 });
  const lines = await page.evaluate(hashBeastsInPage, { debug });
  for (const line of lines) console.log(line);
  await driver.closeBrowser(browser);
  return lines;
}

module.exports = {
  focusCrowdTargetInPage,
  hashBeastsInPage,
  hashCrowdMeshesInPage,
  hashFiguresInPage,
  keepArraysInPage,
  parseGroundHashArgs,
  parseHashSceneArgs,
  prepareCrowdHashInPage,
  runBeastHash,
  runCrowdHash,
  runFigureHash,
  runGroundHash,
  sampleGroundLatticeInPage,
  waitSceneReachInPage,
};
