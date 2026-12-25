// Tree look and dense-wood benchmark runners built on a Roamwright page driver.
// Inspects instanced `tree:<kind>` meshes from four distances (`runTreeLook`) and benchmarks GPU frame time
// across the densest 100 m square of a given tree kind (`runTreeBench`).
'use strict';
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

/** Default camera distances for `runTreeLook`: `[view, metresBack, metresUp, lookHeightScale]`. */
const TREE_LOOK_VIEWS = [
  ['eye', 13, 1.7, 3.5],
  ['above', 20, 17, 3],
  ['middle', 55, 6, 4],
  ['far', 240, 30, 4],
];

/** Default camera distances for `runTreeBench`: `[view, metresBack, metresUp]`. */
const TREE_BENCH_VIEWS = [
  ['eye', 70, 1.7],
  ['over', 90, 22],
];

/**
 * Parses CLI arguments for `runTreeLook`: `<name> [kind=1] [x,z] [hour=0.42] [width=1728] [height=1117]`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ name: string, kind: string, near: [number, number] | null, hour: number, width: number, height: number }}
 */
function parseTreeLookArgs(argv = []) {
  const [name = 'tree', kind = '1', nearStr = '', hour = '0.42', width = 1728, height = 1117] = argv;
  const near = nearStr ? nearStr.split(',').map(Number) : null;
  return { name, kind: String(kind), near, hour: +hour, width: +width, height: +height };
}

/**
 * Parses CLI arguments for `runTreeBench`: `<name> [kind=1] [quality=high]`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ name: string, kind: string, quality: string }}
 */
function parseTreeBenchArgs(argv = []) {
  const [name = 'trees', kind = '1', quality = 'high'] = argv;
  return { name, kind: String(kind), quality };
}

/**
 * Places the visitor at `(x, z, yaw)` inside `window[debug]`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, x: number, z: number, yaw?: number }} arg
 */
function placeVisitorInPage({ debug, x, z, yaw = 0 }) {
  window[debug].placePlayer(x, z, yaw);
}

/**
 * Finds the nearest instanced tree of `meshPrefix + kind` to the camera and chooses the openest
 * of 16 compass headings (fewest blocking trees within 3..60 m along and 6 m aside).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, kind: string, meshPrefix?: string }} arg
 * @returns {{ d: number, x: number, y: number, z: number, scale: number, open: number } | null}
 */
function findNearestTreeInPage({ debug, kind, meshPrefix = 'tree:' }) {
  const { THREE, scene, camera } = window[debug];
  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const all = [];
  let best = null;
  scene.traverse(o => {
    if (!o.isInstancedMesh || !o.name?.startsWith(meshPrefix)) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      at.setFromMatrixPosition(m);
      all.push([at.x, at.z]);
      const d = Math.hypot(at.x - camera.position.x, at.z - camera.position.z);
      if (o.name === meshPrefix + kind && (!best || d < best.d))
        best = { d, x: at.x, y: at.y, z: at.z, scale: new THREE.Vector3().setFromMatrixScale(m).y };
    }
  });
  if (!best) return null;
  let open = 0,
    fewest = Infinity;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2,
      dx = Math.sin(a),
      dz = Math.cos(a);
    const blocking = all.filter(([x, z]) => {
      const along = (x - best.x) * dx + (z - best.z) * dz,
        aside = Math.abs((x - best.x) * dz - (z - best.z) * dx);
      return along > 3 && along < 60 && aside < 6;
    }).length;
    if (blocking < fewest) [fewest, open] = [blocking, a];
  }
  return { ...best, open };
}

/**
 * Poses the inspect camera along `tree.open` at `(distance, up)` aimed at `tree.y + look * tree.scale`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, tree: object, distance: number, up: number, look: number, hour: number }} arg
 * @returns {{ y: number }}
 */
function poseTreeViewInPage({ debug, tree, distance, up, look, hour }) {
  const app = window[debug];
  app.holdQuality(true);
  app.env.flow = false;
  app.env.time = hour;
  app.state.mode = 'inspect';
  const x = tree.x + Math.sin(tree.open) * distance;
  const z = tree.z + Math.cos(tree.open) * distance;
  const y = Math.max(tree.y, app.space.ground(x, z)) + up;
  app.camera.position.set(x, y, z);
  app.camera.lookAt(tree.x, tree.y + look * tree.scale, tree.z);
  return { y: +y.toFixed(1) };
}

/**
 * Finds the `cellSize`-metre grid square containing the most instanced trees of `meshPrefix + kind`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, kind: string, meshPrefix?: string, cellSize?: number }} arg
 * @returns {{ x: number, z: number, count: number } | null}
 */
function findDensestTreeSquareInPage({ debug, kind, meshPrefix = 'tree:', cellSize = 100 }) {
  const { THREE, scene } = window[debug];
  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const squares = new Map();
  scene.traverse(o => {
    if (o.name !== meshPrefix + kind) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      at.setFromMatrixPosition(m);
      const key = Math.floor(at.x / cellSize) + ':' + Math.floor(at.z / cellSize);
      squares.set(key, (squares.get(key) ?? 0) + 1);
    }
  });
  let best = null;
  for (const [key, count] of squares) if (!best || count > best.count) best = { key, count };
  if (!best) return null;
  const [cx, cz] = best.key.split(':').map(Number);
  return { x: cx * cellSize + cellSize / 2, z: cz * cellSize + cellSize / 2, count: best.count };
}

/**
 * Poses the inspect camera south of the densest wood square looking across its crowns.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, wood: { x: number, z: number }, back: number, up: number, hour: number }} arg
 */
function poseTreeBenchViewInPage({ debug, wood, back, up, hour }) {
  const app = window[debug];
  app.holdQuality(true);
  app.env.flow = false;
  app.env.time = hour;
  app.state.mode = 'inspect';
  const x = wood.x;
  const z = wood.z + back;
  const y = app.space.ground(x, z) + up;
  app.camera.position.set(x, y, z);
  app.camera.lookAt(wood.x, app.space.ground(wood.x, wood.z) + 4, wood.z);
}

/**
 * Captures four stills (`eye`, `above`, `middle`, `far`) of the nearest tree of a given kind from its openest side.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<name> [kind=1] [x,z] [hour=0.42] [width] [height]`).
 * @param {string} [options.address=''] Route address to enter.
 * @param {string} [options.meshPrefix='tree:'] Instanced mesh name prefix.
 * @param {Array} [options.views=TREE_LOOK_VIEWS]
 * @returns {Promise<{ tree: object, files: string[] }>}
 */
async function runTreeLook(driver, { argv = [], address = '', meshPrefix = 'tree:', views = TREE_LOOK_VIEWS } = {}) {
  const { name, kind, near, hour, width, height } = parseTreeLookArgs(argv);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width, height } });
  await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(3000);
  await page.addStyleTag({ content: `${INFO_CARD_PARTS.card}, #keys, .card { display: none !important; }` });
  if (near) {
    await page.evaluate(placeVisitorInPage, { debug, x: near[0], z: near[1], yaw: 0 });
    await page.waitForTimeout(5000);
  }
  const tree = await page.evaluate(findNearestTreeInPage, { debug, kind, meshPrefix });
  if (!tree) {
    console.log('FAILED no tree of kind', kind, 'is built near there');
    await driver.closeBrowser(browser);
    process.exit(1);
  }
  console.log(
    'tree',
    JSON.stringify({ x: +tree.x.toFixed(1), z: +tree.z.toFixed(1), scale: +tree.scale.toFixed(2), open: +tree.open.toFixed(2) }),
  );
  const files = [];
  for (const [view, distance, up, look] of views) {
    const said = await page.evaluate(poseTreeViewInPage, { debug, tree, distance, up, look, hour });
    await page.waitForTimeout(2500);
    const outFile = `${driver.OUT}/${name}-${view}.jpg`;
    await page.screenshot({ path: outFile, type: 'jpeg', quality: 82 });
    files.push(outFile);
    console.log('saved', `${name}-${view}`, JSON.stringify(said));
  }
  await driver.closeBrowser(browser);
  return { tree, files };
}

/**
 * Benchmarks GPU frame cost looking across the densest 100 m square of a given tree kind (`bench()` x 3 per view)
 * and saves a still of each view.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]] Raw CLI arguments (`<name> [kind=1] [quality=high]`).
 * @param {string} [options.address=''] Route address to enter.
 * @param {string} [options.meshPrefix='tree:'] Instanced mesh name prefix.
 * @param {number} [options.hour=0.45] Time of day (`0..1`).
 * @param {Array} [options.views=TREE_BENCH_VIEWS]
 * @returns {Promise<{ wood: object, views: Record<string, Array<object>> }>}
 */
async function runTreeBench(driver, { argv = [], address = '', meshPrefix = 'tree:', hour = 0.45, views = TREE_BENCH_VIEWS } = {}) {
  const { name, kind, quality } = parseTreeBenchArgs(argv);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1728, height: 1117 }, deviceScaleFactor: 2 });
  await driver.applyStorage(ctx, { quality, muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(3000);
  const wood = await page.evaluate(findDensestTreeSquareInPage, { debug, kind, meshPrefix, cellSize: 100 });
  if (!wood) {
    console.log('FAILED no tree of kind', kind);
    await driver.closeBrowser(browser);
    process.exit(1);
  }
  console.log('wood', JSON.stringify(wood));
  await page.evaluate(placeVisitorInPage, { debug, x: wood.x, z: wood.z + 70, yaw: Math.PI });
  await page.waitForTimeout(6000);
  const results = {};
  for (const [view, back, up] of views) {
    await page.evaluate(poseTreeBenchViewInPage, { debug, wood, back, up, hour });
    await page.waitForTimeout(3000);
    const runs = [];
    for (let k = 0; k < 3; k++) runs.push(await page.evaluate(d => window[d].bench(), debug));
    await page.screenshot({ path: `${driver.OUT}/${name}-${view}.jpg`, type: 'jpeg', quality: 78 });
    console.log(view, JSON.stringify(runs));
    results[view] = runs;
  }
  await driver.closeBrowser(browser);
  return { wood, views: results };
}

module.exports = {
  TREE_BENCH_VIEWS,
  TREE_LOOK_VIEWS,
  findDensestTreeSquareInPage,
  findNearestTreeInPage,
  parseTreeBenchArgs,
  parseTreeLookArgs,
  placeVisitorInPage,
  poseTreeBenchViewInPage,
  poseTreeViewInPage,
  runTreeBench,
  runTreeLook,
};
