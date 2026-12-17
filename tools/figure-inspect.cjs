// Character, crowd, and head-sheet visual inspection runners built on a Roamwright page driver:
// five-angle character inspection at home (`runPersonLook`), street-level crowd still (`runCrowdLook`),
// and multi-actor head contact sheet (`runHeadSheet`).
'use strict';

/** Default views for `runPersonLook`: `[view, turnRadians, distanceMetres, lookHeightShare]`. */
const PERSON_LOOK_VIEWS = [
  ['front', 0, 2.6, 0.55],
  ['three', 0.75, 2.6, 0.55],
  ['side', 1.57, 2.6, 0.55],
  ['back', 3.14, 2.6, 0.55],
  ['face', 0.35, 0.95, 0.92],
];

const DEFAULT_HUD_SELECTORS = '#hud, #card, #hints, #debug, #toast, #btns, #compass, #wp, #objective, #locname, #flybtns, #joy, #cross';

/**
 * Parses CLI arguments for `runPersonLook`: `<name> <characterId> [hour=0.4] [width=1400] [height=1000]`.
 *
 * @param {string[]} [argv=[]]
 * @param {object} [defaults]
 * @param {string} [defaults.defaultId='']
 * @returns {{ name: string, id: string, hour: number, width: number, height: number }}
 */
function parsePersonLookArgs(argv = [], { defaultId = '' } = {}) {
  const [name = 'person', id = defaultId, hour = '0.4', width = 1400, height = 1000] = argv;
  return { name, id, hour: +hour, width: +width, height: +height };
}

/**
 * Parses CLI arguments for `runCrowdLook`: `<name> <address> <kind> <member> <hour> [metres] [width] [height] [fov]`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ name: string, address: string, kind: string, member: number, hour: number, metres: number, width: number, height: number, fov: number }}
 */
function parseCrowdLookArgs(argv = []) {
  const [name = 'crowd', address = '', kind = 'city', member = '0', hour = '0.5', metres = '4', width = '1280', height = '720', fov = ''] =
    argv;
  return {
    name,
    address,
    kind,
    member: +member,
    hour: +hour,
    metres: +metres,
    width: +width,
    height: +height,
    fov: +fov || 0,
  };
}

/**
 * Parses CLI arguments and semicolon-delimited options string for `runHeadSheet`.
 *
 * @param {string[]} [argv=[]]
 * @param {object} [defaults]
 * @param {string} [defaults.defaultIds='']
 * @returns {{ name: string, address: string, ids: string[], time: number, dist: number, angle: number, where: string, script: string, cell: number, view: number, pose: string, expr: number[] | null, frames: number, aim: number[], beside: string, cols: number }}
 */
function parseHeadSheetArgs(argv = [], { defaultIds = '' } = {}) {
  const [
    name = 'heads',
    address = '',
    idsStr = defaultIds,
    time = '0.4',
    dist = '0.9',
    angle = '20',
    where = 'sky',
    script = '',
    optStr = '',
  ] = argv;
  const opt = Object.fromEntries(
    String(optStr || '')
      .split(';')
      .filter(Boolean)
      .map(kv => kv.split('=')),
  );
  return {
    name,
    address,
    ids: String(idsStr).split(',').filter(Boolean),
    time: +time,
    dist: +dist,
    angle: +angle,
    where,
    script,
    cell: +(opt.cell || 360),
    view: +(opt.view || 0.2),
    pose: opt.pose || '',
    expr: opt.expr ? JSON.parse(opt.expr) : null,
    frames: +(opt.frames || 1),
    aim: (opt.aim || '0,0.12,0.03').split(',').map(Number),
    beside: opt.beside || '',
    cols: +(opt.cols || 5),
  };
}

/**
 * Computes the vertical field of view (degrees) that frames half-height `view * scale` at distance `dist`.
 *
 * @param {number} view Half-height framed in metres.
 * @param {number} scale Actor vertical scale.
 * @param {number} dist Camera distance in metres.
 * @returns {number}
 */
function headCameraFov(view, scale, dist) {
  return (2 * Math.atan((view * scale) / dist) * 180) / Math.PI;
}

/**
 * Finds a character's first home anchor in `window[debug]` and moves the visitor beside them so their figure raises.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string }} arg
 * @returns {{ x: number, z: number } | null}
 */
function locateActorHomeInPage({ debug, id }) {
  const app = window[debug];
  const a = app.actors[id];
  if (!a) return null;
  const home = [].concat(a.def.home)[0];
  const anchor = app.findPlace(home.at).at;
  const x = anchor.x + (home.d?.[0] ?? 0);
  const z = anchor.z + (home.d?.[1] ?? 0);
  app.placePlayer(x + 6, z + 6, 0);
  return { x, z };
}

/**
 * Aims the inspect camera at `(x, ground + 1, z)` so an actor there enters frustum and builds their near mesh.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, x: number, z: number }} arg
 */
function focusPointForActorInPage({ debug, x, z }) {
  const app = window[debug];
  const y = typeof app.terrainHeight === 'function' ? app.terrainHeight(x, z) : app.space.ground(x, z);
  app.state.mode = 'inspect';
  app.camera.position.set(x + 3, y + 1.6, z + 3);
  app.camera.lookAt(x, y + 1, z);
}

/**
 * Checks whether an actor has both its base and near figure built.
 * Passed to `page.waitForFunction`; must remain self-contained.
 *
 * @param {{ debug: string, id: string }} arg
 * @returns {boolean}
 */
function waitActorNearBuiltInPage({ debug, id }) {
  const a = window[debug]?.actors?.[id];
  return !!(a && a.built && a.nearBuilt);
}

/**
 * Poses the inspect camera at `(turn, distance, look)` relative to an actor's bounding box and facing.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string, turn: number, distance: number, look: number, hour: number }} arg
 * @returns {{ tall: number }}
 */
function posePersonViewInPage({ debug, id, turn, distance, look, hour }) {
  const app = window[debug];
  const { THREE, camera } = app;
  const g = app.actors[id].group;
  const box = new THREE.Box3().setFromObject(g);
  const tall = box.max.y - box.min.y;
  const facing = g.rotation.y + turn;
  const aim = new THREE.Vector3(g.position.x, box.min.y + tall * look, g.position.z);
  app.holdQuality(true);
  app.env.flow = false;
  app.env.time = hour;
  app.state.mode = 'inspect';
  camera.position.set(aim.x + Math.sin(facing) * distance, aim.y + 0.05, aim.z + Math.cos(facing) * distance);
  camera.lookAt(aim);
  return { tall: +tall.toFixed(2) };
}

/**
 * Stands the visitor on a crowd member's street walk facing its midpoint and hides HUD overlays.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, kind: string, member: number, hour: number, metres: number, fov: number, hideSelectors?: string }} arg
 * @returns {{ members: number, at: number[], looks: string }}
 */
function positionCrowdLookInPage({
  debug,
  kind,
  member,
  hour,
  metres,
  fov,
  hideSelectors = '#hud, #card, #hints, #toast, #btns, #compass, #wp, #objective, #locname, #flybtns, #joy, #cross',
}) {
  const app = window[debug];
  const crowd = app.crowds.find(c => c.kind === kind && c.list.length > member);
  const who = crowd.list[member];
  app.env.flow = false;
  app.env.time = hour;
  if (app.holdQuality) app.holdQuality(true);
  if (typeof document !== 'undefined') document.querySelectorAll(hideSelectors).forEach(e => (e.style.display = 'none'));
  const walks = Number.isFinite(who.bx) && Math.hypot(who.bx - who.ax, who.bz - who.az) > 1;
  const mx = walks ? (who.ax + who.bx) / 2 : who.ax;
  const mz = walks ? (who.az + who.bz) / 2 : who.az;
  const dx = walks ? who.bx - who.ax : 1;
  const dz = walks ? who.bz - who.az : 0;
  const len = Math.hypot(dx, dz);
  const x = mx - (dx / len) * metres;
  const z = mz - (dz / len) * metres;
  if (app.state.fly) app.setFly(false);
  app.placePlayer(x, z, Math.atan2(mx - x, mz - z));
  if (fov) {
    app.camera.fov = fov;
    app.state.baseFov = fov;
    app.camera.updateProjectionMatrix();
  }
  return {
    members: crowd.list.length,
    at: [mx, mz].map(v => +v.toFixed(1)),
    looks: crowd.list
      .slice(0, 40)
      .map(p => p.look)
      .join(','),
  };
}

/**
 * Places a single actor (and optional comparison actor beside them) at the visitor's position for head inspection.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string, time: number, where: string, pose: string, expr: number[] | null, beside: string }} arg
 * @returns {string} `'ok'` or `'no actor <id>'`.
 */
function placeHeadActorInPage({ debug, id, time, where, pose, expr, beside }) {
  const app = window[debug];
  const a = app.actors[id];
  if (!a) return 'no actor ' + id;
  for (const b of Object.values(app.actors)) if (b !== a && b.active && b.space === app.space.id) b.active = false;
  app.env.flow = false;
  app.env.time = time;
  app.state.mode = 'inspect';
  const p = app.player.pos || app.camera.position;
  const x = p.x,
    z = p.z;
  const groundY = typeof app.terrainHeight === 'function' ? app.terrainHeight(x, z) : app.space.ground(x, z);
  a.space = app.space.id;
  a.active = true;
  a.inScene = false;
  a.move = null;
  a.home = null;
  a.x = x;
  a.z = z;
  a.px = x;
  a.pz = z;
  a.yaw = 0.6;
  a.fixY = where === 'sky' ? groundY + 40 : null;
  if (pose) a.pose = pose;
  if (expr) a.expression = [0, 1, 2, 3, 4].map(i => expr[i] || 0); // smile, anger, raised, grief, gape
  const b = beside && app.actors[beside];
  if (b) {
    b.space = app.space.id;
    b.active = true;
    b.inScene = false;
    b.move = null;
    b.home = null;
    b.x = b.px = x + 0.95 * Math.cos(0.6);
    b.z = b.pz = z - 0.95 * Math.sin(0.6);
    b.yaw = 0.6;
    b.fixY = a.fixY;
  }
  return 'ok';
}

/**
 * Aims the camera at an actor's head bone and sets FOV so the head fills the still at any distance.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string, dist: number, angle: number, view: number, aim: number[] }} arg
 * @returns {string}
 */
function aimHeadCameraInPage({ debug, id, dist, angle, view, aim }) {
  const app = window[debug];
  const a = app.actors[id];
  const T = app.THREE;
  a.head.updateWorldMatrix(true, false);
  const h = new T.Vector3(...aim);
  a.head.localToWorld(h);
  const yaw = a.yaw + (angle * Math.PI) / 180;
  const s = a.group.scale.y;
  app.camera.position.set(h.x + Math.sin(yaw) * dist * s, h.y + 0.02 * s, h.z + Math.cos(yaw) * dist * s);
  app.camera.lookAt(h.x, h.y, h.z);
  const fov = (2 * Math.atan((view * s) / dist) * 180) / Math.PI;
  app.camera.fov = fov;
  app.state.baseFov = fov;
  app.camera.updateProjectionMatrix();
  app.camera.updateMatrixWorld();
  return a.kind + ' h ' + s.toFixed(2) + ' head at ' + h.y.toFixed(2) + ' ' + (a.hi && a.hi.visible ? 'near' : 'far');
}

/**
 * Shoots five stills (`front`, `three`, `side`, `back`, `face`) of one character where they stand at home.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.defaultId='']
 * @param {string} [options.address='']
 * @param {Array} [options.views=PERSON_LOOK_VIEWS]
 * @returns {Promise<{ id: string, files: string[] }>}
 */
async function runPersonLook(driver, { argv = [], defaultId = '', address = '', views = PERSON_LOOK_VIEWS } = {}) {
  const { name, id, hour, width, height } = parsePersonLookArgs(argv, { defaultId });
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width, height } });
  await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(2000);
  await page.addStyleTag({ content: '#card, #keys, .card { display: none !important; }' });
  const at = await page.evaluate(locateActorHomeInPage, { debug, id });
  if (!at) {
    console.log('FAILED no character', id);
    await driver.closeBrowser(browser);
    process.exit(1);
  }
  await page.waitForTimeout(4000);
  await page.evaluate(focusPointForActorInPage, { debug, x: at.x, z: at.z });
  await page.waitForFunction(waitActorNearBuiltInPage, { debug, id }, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const files = [];
  for (const [view, turn, distance, look] of views) {
    const said = await page.evaluate(posePersonViewInPage, { debug, id, turn, distance, look, hour });
    await page.waitForTimeout(2000);
    const outFile = `${driver.OUT}/${name}-${view}.jpg`;
    await page.screenshot({ path: outFile, type: 'jpeg', quality: 86 });
    files.push(outFile);
    console.log('saved', `${name}-${view}`, JSON.stringify(said));
  }
  await driver.closeBrowser(browser);
  return { id, files };
}

/**
 * Takes a walking-height still of a crowd member along their street walk.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @returns {Promise<{ info: object, file: string }>}
 */
async function runCrowdLook(driver, { argv = [] } = {}) {
  const { name, address, kind, member, hour, metres, width, height, fov } = parseCrowdLookArgs(argv);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width, height } });
  await driver.applyStorage(page, { quality: 'high', muted: '1' });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => (m.type() === 'error' || /WebGL|INVALID/.test(m.text())) && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(positionCrowdLookInPage, { debug, kind, member, hour, metres, fov });
  console.log(JSON.stringify(info));
  await page.waitForTimeout(6000);
  const file = `${driver.OUT}/${name}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
  console.log('saved', name, JSON.stringify(await page.evaluate(d => (window[d].bench ? 'bench there' : ''), debug)));
  console.log(
    'LOG',
    JSON.stringify(await page.evaluate(d => window[d].log('warn').slice(-6).concat(window[d].log('error').slice(-6)), debug)).slice(
      0,
      1200,
    ),
  );
  await browser.close();
  return { info, file };
}

/**
 * Shoots close-up head stills of named actors and stitches them onto one labelled contact sheet (`<OUT>/<name>.jpg`).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.defaultIds='']
 * @returns {Promise<{ file: string, count: number }>}
 */
async function runHeadSheet(driver, { argv = [], defaultIds = '' } = {}) {
  const parsed = parseHeadSheetArgs(argv, { defaultIds });
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width: parsed.cell, height: parsed.cell } });
  await driver.applyStorage(page, { quality: 'high' });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => (m.type() === 'error' || /WebGL|INVALID/.test(m.text())) && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(parsed.address), { titledMs: 180000 });
  await page.waitForTimeout(3000);
  await page.evaluate(
    ([d, selectors]) => {
      if (window[d].holdQuality) window[d].holdQuality(true);
      document.querySelectorAll(selectors).forEach(e => (e.style.display = 'none'));
    },
    [debug, DEFAULT_HUD_SELECTORS],
  );
  if (parsed.script) console.log('script ->', JSON.stringify(await page.evaluate(parsed.script)));
  const shots = [];
  for (const id of parsed.ids) {
    const r = await page.evaluate(placeHeadActorInPage, {
      debug,
      id,
      time: parsed.time,
      where: parsed.where,
      pose: parsed.pose,
      expr: parsed.expr,
      beside: parsed.beside,
    });
    if (r !== 'ok') {
      console.log(r);
      continue;
    }
    await page.waitForTimeout(900);
    const aim = await page.evaluate(aimHeadCameraInPage, {
      debug,
      id,
      dist: parsed.dist,
      angle: parsed.angle,
      view: parsed.view,
      aim: parsed.aim,
    });
    for (let k = 0; k < parsed.frames; k++) {
      await page.waitForTimeout(k ? 170 : 500);
      shots.push([id, (await page.screenshot({ type: 'jpeg', quality: 85 })).toString('base64')]);
    }
    console.log(id, aim);
  }
  const cols = Math.min(shots.length || 1, parsed.cols);
  const rows = Math.ceil(shots.length / cols) || 1;
  const sheet = await browser.newPage({ viewport: { width: cols * parsed.cell, height: rows * (parsed.cell + 18) } });
  await sheet.setContent(
    `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${parsed.cell}px);font:12px sans-serif;color:#ddd">` +
      shots
        .map(
          ([id, b]) =>
            `<div><img src="data:image/jpeg;base64,${b}" width=${parsed.cell} height=${parsed.cell} style="display:block"><div style="height:18px">${id}</div></div>`,
        )
        .join('') +
      '</body>',
  );
  await sheet.waitForTimeout(300);
  const file = `${driver.OUT}/${parsed.name}.jpg`;
  await sheet.screenshot({ path: file, type: 'jpeg', quality: 82, fullPage: true });
  console.log('saved', parsed.name);
  await browser.close();
  return { file, count: shots.length };
}

module.exports = {
  PERSON_LOOK_VIEWS,
  aimHeadCameraInPage,
  focusPointForActorInPage,
  headCameraFov,
  locateActorHomeInPage,
  parseCrowdLookArgs,
  parseHeadSheetArgs,
  parsePersonLookArgs,
  placeHeadActorInPage,
  posePersonViewInPage,
  positionCrowdLookInPage,
  runCrowdLook,
  runHeadSheet,
  runPersonLook,
  waitActorNearBuiltInPage,
};
