// Scene-level close-up inspection runners built on a Roamwright page driver:
// hand/grip close-up inspection (`runHandLook`) and troop standard-bearer tracking (`runBearerLook`).
'use strict';
const { seekSceneInPage, startSceneInPage, waitSceneReady } = require('./scene-run.cjs');
const { waitSceneReachInPage } = require('./geometry-hash.cjs');

/**
 * Parses CLI arguments for `runHandLook`:
 * `<address> <sceneId> <second> <actorId> <name> [views='cam'] [hour=''] [metres='0.3'] [eased=''] [hand='right']`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ address: string, sceneId: string, at: number, actorId: string, name: string, views: string[], singleCam: boolean, hour: string, metres: number, eased: string, left: boolean }}
 */
function parseHandLookArgs(argv = []) {
  const [
    address = '',
    sceneId = '',
    at = '0',
    actorId = '',
    name = 'hand',
    viewsStr = 'cam',
    hour = '',
    metres = '0.3',
    eased = '',
    hand = 'right',
  ] = argv;
  return {
    address,
    sceneId,
    at: +at,
    actorId,
    name,
    views: String(viewsStr).split(',').filter(Boolean),
    singleCam: viewsStr === 'cam',
    hour,
    metres: +metres,
    eased,
    left: hand === 'left',
  };
}

/**
 * Parses CLI arguments for `runBearerLook`:
 * `<address> <sceneId> <second> <name> [which='0'] [hour=''] [views='fist,close,mid,air'] [still='']`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ address: string, sceneId: string, at: number, name: string, which: string, hour: string, views: string[], still: string }}
 */
function parseBearerLookArgs(argv = []) {
  const [address = '', sceneId = '', at = '0', name = 'bearer', which = '0', hour = '', viewsStr = 'fist,close,mid,air', still = ''] = argv;
  return {
    address,
    sceneId,
    at: +at,
    name,
    which,
    hour,
    views: String(viewsStr).split(',').filter(Boolean),
    still,
  };
}

/**
 * Pauses the director at the current beat, optionally overrides the scene hour and grip easing,
 * and starts a camera follow loop targeting an actor's hand (`handR` or `handL`).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, actorId: string, hour: string, metres: number, eased: string, left: boolean }} arg
 * @returns {{ bends: boolean, r: number|undefined, eased: number|undefined, bones: number, item: string, armed: boolean, near: boolean, triangles: number }}
 */
function setupHandFollowInPage({ debug, actorId, hour, metres, eased, left }) {
  const app = window[debug];
  const a = app.actors[actorId];
  const wrist = left ? a.handL : a.handR;
  const grip = left ? a.gripL : a.gripR;
  const side = left ? -1 : 1;
  app.director.paused = true;
  if (hour) {
    app.env.ovTarget = -1;
    app.env.override = +hour;
  }
  const c = app.camera;
  const V = c.position.constructor;
  const at = new V(),
    eye = new V(),
    way = new V();
  const aim = () => wrist.localToWorld(at.set(-side * 0.02, -0.075, 0.004));
  wrist.updateWorldMatrix(true, false);
  const seen = c.position.clone().sub(aim()).normalize();
  app.state.mode = 'inspect';
  if (eased && grip) {
    grip.eased = +eased;
    grip.takes = 1e9;
  }
  const SIDES = {
    palm: [-side, 0.15, 0.25],
    back: [side, 0.15, 0.25],
    thumb: [-side * 0.25, 0.2, 1],
    little: [-side * 0.25, 0.2, -1],
    tips: [-side * 0.3, -1, 0.3],
  };
  window.__view = 'cam';
  const wide = c.fov;
  const follow = () => {
    if (app.state.mode !== 'inspect') app.state.mode = 'inspect';
    wrist.updateWorldMatrix(true, false);
    aim();
    const v = window.__view;
    const out = SIDES[v];
    if (out) way.set(out[0], out[1], out[2]).transformDirection(wrist.matrixWorld);
    else way.copy(seen);
    eye.copy(at).addScaledVector(way, v === 'arm' ? 1.2 : metres);
    if (!out) eye.y += v === 'arm' ? 0.25 : 0.04;
    c.position.copy(eye);
    c.lookAt(at);
    c.updateMatrixWorld();
    const lens = metres > 0.4 && v !== 'arm' ? 18 : wide;
    if (c.fov !== lens) {
      c.fov = lens;
      c.updateProjectionMatrix();
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(follow);
  };
  follow();
  return {
    bends: !!grip,
    r: grip && grip.r,
    eased: grip && grip.eased,
    bones: a.hi.skeleton.bones.length,
    item: a.def.look.item || '',
    armed: !!a.armed,
    near: a.nearBuilt,
    triangles: a.hi.geometry.index ? a.hi.geometry.index.count / 3 : 0,
  };
}

/**
 * Pauses the director, finds a crowd standard-bearer matching `which` (`'m'`, `'w'`, `'f'`, or visible index),
 * and starts a camera follow loop tracking their held standard.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, which: string, hour: string, still: string }} arg
 * @returns {object}
 */
function setupBearerFollowInPage({ debug, which, hour, still }) {
  const app = window[debug];
  app.director.paused = true;
  if (hour) {
    app.env.ovTarget = -1;
    app.env.override = +hour;
  }
  app.state.mode = 'inspect';
  if (still) {
    for (const c of app.crowds)
      for (const m of c.list)
        if (m.move !== undefined && m.slotX !== undefined) {
          m.move = null;
          m.speed = 0;
        }
  }
  const bearers = app.crowds.flatMap(c => c.list.filter(g => g.held));
  const g =
    which === 'm'
      ? bearers.find(b => b.mounted && b.home !== -1)
      : which === 'w'
        ? bearers.find(b => !b.mounted && b.home !== -1 && !b.fall)
        : which === 'f'
          ? bearers.find(b => b.home !== -1 && b.fall)
          : bearers.filter(b => b.home !== -1)[+which];
  window.__bearer = g;
  window.__view = 'mid';
  const V = app.camera.position.constructor;
  const c = app.camera;
  const eye = new V(),
    fist = new V();
  const follow = () => {
    if (window.__bearer) {
      if (app.state.mode !== 'inspect') app.state.mode = 'inspect';
      const h = g.held,
        fx = Math.sin(g.dir),
        fz = Math.cos(g.dir);
      fist.set(h.x, h.y, h.z);
      if (window.__view === 'side') eye.set(h.x + fz * 0.45, h.y + 0.02, h.z - fx * 0.45);
      else if (window.__view === 'top') eye.set(h.x + fx * 0.12 + fz * 0.05, h.y + 0.38, h.z + fz * 0.12 - fx * 0.05);
      else if (window.__view === 'fist') eye.set(h.x + fx * 0.3 + fz * 0.22, h.y + 0.06, h.z + fz * 0.3 - fx * 0.22);
      else if (window.__view === 'close') eye.set(h.x + fx * 0.75 + fz * 0.45, h.y + 0.15, h.z + fz * 0.75 - fx * 0.45);
      else if (window.__view === 'down') {
        const y = app.space.ground(h.x, h.z);
        fist.set(h.x + fz * 2.6, y, h.z - fx * 2.6);
        eye.set(h.x - fx * 3 + fz * 1.4, y + 5.5, h.z - fz * 3 - fx * 1.4);
      } else if (window.__view === 'mid') {
        eye.set(g.ax + fx * 3.4 + fz * 1.6, h.floor + 1.65, g.az + fz * 3.4 - fx * 1.6);
        fist.y -= 0.2;
      } else if (window.__view === 'far') {
        eye.set(g.ax + fx * 48 + fz * 30, h.floor + 40, g.az + fz * 48 - fx * 30);
        fist.y -= 1;
      } else {
        eye.set(g.ax + fx * 22 + fz * 14, h.floor + 30, g.az + fz * 22 - fx * 14);
        fist.y -= 1;
      }
      c.position.copy(eye);
      c.lookAt(fist);
      c.updateMatrixWorld();
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(follow);
  };
  follow();
  return {
    bearers: bearers
      .map(b => b.look + (b.mounted ? 'm' : '') + (b.home === -1 ? 'h' : '') + ':' + b.lod + (b.held.frame === app.state.frame ? 'd' : ''))
      .join(' '),
    which: +which,
    lod: g.lod,
    mounted: g.mounted,
    role: g.role,
    look: g.look,
    speed: g.speed,
    held: g.held,
  };
}

/**
 * Selects a bearer camera view (and hides crowd meshes for `'bare'`).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, view: string }} arg
 */
function setBearerViewInPage({ debug, view }) {
  window.__view = view === 'bare' ? 'down' : view;
  if (view === 'bare') window[debug].scene.traverse(o => /^Crowd/.test(o.name) && o.material && (o.material.visible = false));
}

/**
 * Reads live bearer and camera telemetry for logging after each view settle.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string }} arg
 * @returns {object}
 */
function readBearerViewInPage({ debug }) {
  const app = window[debug];
  const c = app.camera.position;
  const g = window.__bearer;
  return {
    look: g.look,
    home: g.home,
    fall: g.fall,
    lod: g.lod,
    frame: g.held.frame === app.state.frame,
    speed: +g.speed.toFixed(2),
    cam: [c.x, c.y, c.z].map(v => +v.toFixed(1)),
    ground: +app.space.ground(c.x, c.z).toFixed(1),
    at: [g.ax, g.az].map(v => +v.toFixed(1)),
    space: app.space.id,
    mode: app.state.mode,
  };
}

async function openSceneBeat(driver, address, sceneId, at, viewport = { width: 960, height: 600 }) {
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport });
  await driver.applyStorage(page, { quality: 'high', muted: '1' });
  const errs = new Set();
  page.on('pageerror', e => errs.add('PAGE ' + e.message.slice(0, 200)));
  page.on('console', m => (m.type() === 'error' || /WebGL|INVALID/.test(m.text())) && errs.add(m.type() + ' ' + m.text().slice(0, 200)));
  await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
  await page.waitForTimeout(2500);
  await page.evaluate(startSceneInPage, { debug, id: sceneId });
  if (!(await waitSceneReady(page, debug))) throw new Error(`Scene ${sceneId} did not start`);
  await page.evaluate(seekSceneInPage, { debug, targetSeconds: at });
  await page.waitForFunction(waitSceneReachInPage, { debug, at }, { timeout: 120000 });
  return { browser, page, errs };
}

/**
 * Shoots close-up stills of an actor's hand at a held beat of a scene.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @returns {Promise<{ grip: object, files: string[] }>}
 */
async function runHandLook(driver, { argv = [] } = {}) {
  const parsed = parseHandLookArgs(argv);
  const debug = driver.contract;
  const { browser, page, errs } = await openSceneBeat(driver, parsed.address, parsed.sceneId, parsed.at);
  const grip = await page.evaluate(setupHandFollowInPage, {
    debug,
    actorId: parsed.actorId,
    hour: parsed.hour,
    metres: parsed.metres,
    eased: parsed.eased,
    left: parsed.left,
  });
  console.log(JSON.stringify(grip));
  const files = [];
  for (const v of parsed.views) {
    await page.evaluate(x => {
      window.__view = x;
    }, v);
    await page.waitForTimeout(1500);
    const stem = parsed.singleCam ? parsed.name : `${parsed.name}-${v}`;
    const outFile = `${driver.OUT}/${stem}.jpg`;
    await page.screenshot({ path: outFile, type: 'jpeg', quality: 85 });
    files.push(outFile);
    console.log('saved', stem);
  }
  for (const e of errs) console.log('ERR', e);
  await driver.closeBrowser(browser);
  return { grip, files };
}

/**
 * Parses CLI arguments for `runSeatLook`:
 * `<address> <sceneId> <second> <actorId[,actorId...]> <name> [views='side,front,quarter'] [hour=''] [metres='3.2']`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ address: string, sceneId: string, at: number, actors: string[], name: string, views: string[], hour: string, metres: number }}
 */
function parseSeatLookArgs(argv = []) {
  const [address = '', sceneId = '', at = '0', actors = '', name = 'seat', viewsStr = 'side,front,quarter', hour = '', metres = '3.2'] =
    argv;
  return {
    address,
    sceneId,
    at: +at,
    actors: String(actors).split(',').filter(Boolean),
    name,
    views: String(viewsStr || 'side,front,quarter')
      .split(',')
      .filter(Boolean),
    hour,
    metres: +metres || 3.2,
  };
}

/**
 * Pauses the director at the current beat and starts a camera follow loop on the actor `window.__seat` names, aimed at the
 * hips from across their facing (`side`), from before them (`front`) and from between the two (`quarter`), so the seat, the
 * floor and both feet stay in frame. Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, actors: string[], hour: string, metres: number, hideIds?: string[] }} arg `hideIds`: elements hidden
 *   over the still (the performance numbers, the caption).
 * @returns {Array<{ actor: string, pose?: string, seated?: number, seat?: { y: number, table: number } | null, mounted?: boolean, missing?: true }>}
 *   What each named actor sits on.
 */
function setupSeatFollowInPage({ debug, actors, hour, metres, hideIds = ['perf', 'scene'] }) {
  const app = window[debug];
  app.director.paused = true;
  if (hour) {
    app.env.ovTarget = -1;
    app.env.override = +hour;
  }
  app.state.mode = 'inspect';
  app.state.debug = false; // no performance numbers over the seat
  for (const id of hideIds) {
    const el = document.getElementById(id);
    if (el) el.hidden = true; // the performance numbers and the caption: the still is of the seat
  }
  window.__seat = actors[0];
  window.__view = 'side';
  const c = app.camera;
  const V = c.position.constructor;
  const at = new V(),
    eye = new V();
  const lens = 34; // at 3.2 m, two metres of height: the floor to above the head, so the seat and both feet are in frame
  const follow = () => {
    if (app.state.mode !== 'inspect') app.state.mode = 'inspect';
    const a = app.actors[window.__seat];
    if (a) {
      const fx = Math.sin(a.yaw),
        fz = Math.cos(a.yaw), // the way they face
        v = window.__view,
        d = metres;
      // A pillion's ground height stays on the street even when its figure is riding above it.
      let aimY = a.y + 0.6;
      if (a.link?.kind === 'pillion' && a.legL) aimY = a.legL.getWorldPosition(at).y;
      at.set(a.x, aimY, a.z);
      if (v === 'front') eye.set(a.x + fx * d, aimY + 0.3, a.z + fz * d);
      else if (v === 'quarter') eye.set(a.x + (fx + fz) * d * 0.7, aimY + 0.3, a.z + (fz - fx) * d * 0.7);
      else if (v === 'other-side') eye.set(a.x - fz * d, aimY + 0.25, a.z + fx * d);
      else eye.set(a.x + fz * d, aimY + 0.25, a.z - fx * d); // the side: across their facing, from their left
      c.position.copy(eye);
      c.lookAt(at);
      c.updateMatrixWorld();
      if (c.fov !== lens) {
        c.fov = lens;
        c.updateProjectionMatrix();
      }
    }
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(follow);
  };
  follow();
  return actors.map(id => {
    const a = app.actors[id];
    return a
      ? {
          actor: id,
          pose: a.pose,
          seated: +a.seated.toFixed(2),
          seat: a.seat ? { y: a.seat.y, table: a.seat.table } : null,
          mounted: !!a.mount,
        }
      : { actor: id, missing: true };
  });
}

/**
 * Shoots stills of seated actors at a held beat of a scene: the hips from the side, the front and a three-quarter, one
 * file a view an actor (`<name>-<actor>-<view>.jpg`), and prints what each was given to sit on.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {string[]} [options.hideIds=['perf', 'scene']] Ids of the elements to hide over the still.
 * @returns {Promise<{ info: object[], files: string[] }>}
 */
async function runSeatLook(driver, { argv = [], hideIds = ['perf', 'scene'] } = {}) {
  const parsed = parseSeatLookArgs(argv);
  const debug = driver.contract;
  const { browser, page, errs } = await openSceneBeat(driver, parsed.address, parsed.sceneId, parsed.at, { width: 1280, height: 720 });
  const info = await page.evaluate(setupSeatFollowInPage, {
    debug,
    actors: parsed.actors,
    hour: parsed.hour,
    metres: parsed.metres,
    hideIds,
  });
  for (const i of info) console.log(JSON.stringify(i));
  const files = [];
  for (const actor of parsed.actors) {
    await page.evaluate(x => {
      window.__seat = x;
    }, actor);
    for (const v of parsed.views) {
      await page.evaluate(x => {
        window.__view = x;
      }, v);
      await page.waitForTimeout(1200);
      const stem = `${parsed.name}-${actor}-${v}`;
      const outFile = `${driver.OUT}/${stem}.jpg`;
      await page.screenshot({ path: outFile, type: 'jpeg', quality: 85 });
      files.push(outFile);
    }
  }
  console.log('saved', files.length, 'stills');
  for (const e of errs) console.log('ERR', e);
  await driver.closeBrowser(browser);
  return { info, files };
}

/**
 * Shoots multi-angle stills tracking a troop standard-bearer at a held beat of a scene.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @returns {Promise<{ summary: object, files: string[] }>}
 */
async function runBearerLook(driver, { argv = [] } = {}) {
  const parsed = parseBearerLookArgs(argv);
  const debug = driver.contract;
  const { browser, page, errs } = await openSceneBeat(driver, parsed.address, parsed.sceneId, parsed.at);
  const summary = await page.evaluate(setupBearerFollowInPage, {
    debug,
    which: parsed.which,
    hour: parsed.hour,
    still: parsed.still,
  });
  console.log(JSON.stringify(summary));
  const files = [];
  for (const v of parsed.views) {
    await page.evaluate(setBearerViewInPage, { debug, view: v });
    await page.waitForTimeout(1500);
    const info = await page.evaluate(readBearerViewInPage, { debug });
    const outFile = `${driver.OUT}/${parsed.name}-${v}.jpg`;
    await page.screenshot({ path: outFile, type: 'jpeg', quality: 85 });
    files.push(outFile);
    console.log('saved', `${parsed.name}-${v}`, JSON.stringify(info));
  }
  for (const e of errs) console.log('ERR', e);
  await driver.closeBrowser(browser);
  return { summary, files };
}

module.exports = {
  parseBearerLookArgs,
  parseHandLookArgs,
  parseSeatLookArgs,
  readBearerViewInPage,
  runBearerLook,
  runHandLook,
  runSeatLook,
  setBearerViewInPage,
  setupBearerFollowInPage,
  setupHandFollowInPage,
  setupSeatFollowInPage,
};
