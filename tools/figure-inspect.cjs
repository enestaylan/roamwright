// Character, crowd, and head-sheet visual inspection runners built on a Roamwright page driver:
// five-angle character inspection at home (`runPersonLook`), street-level crowd still (`runCrowdLook`),
// and multi-actor head contact sheet (`runHeadSheet`).
'use strict';
const { writeContactSheet } = require('./contact-sheet.cjs');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

/** Default views for `runPersonLook`: `[view, turnRadians, distanceMetres, lookHeightShare]`. */
const PERSON_LOOK_VIEWS = [
  ['front', 0, 2.6, 0.55],
  ['three', 0.75, 2.6, 0.55],
  ['side', 1.57, 2.6, 0.55],
  ['back', 3.14, 2.6, 0.55],
  ['face', 0.35, 0.95, 0.92],
];

const HUD_SELECTORS = `#hud, ${INFO_CARD_PARTS.card}, #hints, #debug, #toast, #btns, #compass, #wp, #objective, #locname, #flybtns, #joy, #cross`;

/**
 * Parses CLI arguments for `runPersonLook`: `<name> <characterId> [hour=0.4] [width=1400] [height=1000] [address]`.
 *
 * @param {string[]} [argv=[]]
 * @param {object} [defaults]
 * @param {string} [defaults.defaultId='']
 * @param {string} [defaults.defaultAddress='']
 * @returns {{ name: string, id: string, hour: number, width: number, height: number, address: string }}
 */
function parsePersonLookArgs(argv = [], { defaultId = '', defaultAddress = '' } = {}) {
  const [name = 'person', id = defaultId, hour = '0.4', width = 1400, height = 1000, address = defaultAddress] = argv;
  return { name, id, hour: +hour, width: +width, height: +height, address };
}

/**
 * Parses CLI arguments for `runCrowdLook`: `<name> <address> <kind> <member> <hour> [metres] [width] [height] [fov] [frames] [gap]`.
 * `member` is an index, or `company`, `company1`, ... for the first of those who go in company, the next, and so on. With
 * `frames` it takes that many, `gap` seconds apart, from beside that member's way as they come by, all on one sheet.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ name: string, address: string, kind: string, member: number | string, hour: number, metres: number, width: number, height: number, fov: number, frames: number, gap: number }}
 */
function parseCrowdLookArgs(argv = []) {
  const [
    name = 'crowd',
    address = '',
    kind = 'city',
    member = '0',
    hour = '0.5',
    metres = '4',
    width = '1280',
    height = '720',
    fov = '',
    frames = '1',
    gap = '0.4',
  ] = argv;
  return {
    name,
    address,
    kind,
    member: /^company/.test(member) ? member : +member,
    hour: +hour,
    metres: +metres,
    width: +width,
    height: +height,
    fov: +fov || 0,
    frames: +frames,
    gap: +gap,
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
 * Tells of a character's first home at a place: whether the page knows them, the place they live at, and whether it is laid out yet (a land
 * may lay a town out only once it raises it).
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string }} arg
 * @returns {{ known: boolean, place?: string, laid: boolean }}
 */
function actorHomeInPage({ debug, id }) {
  const app = window[debug];
  const actor = app.actors[id];
  if (!actor) return { known: false, laid: false };
  const place = [].concat(actor.def.home ?? []).find(home => home.at)?.at; // a home may be a room instead, which is no place
  return { known: true, place, laid: !!(place && app.findPlace(place)?.at) };
}

/**
 * Waits until a character's home is laid out. Throws, saying what is wrong, at a character nobody knows, at one with no home, and
 * at a home the opened address does not lay out.
 *
 * @param {object} page
 * @param {{ debug: string, id: string }} who
 * @param {string} address The address the page was opened at.
 * @param {number} [timeout=90000] In milliseconds.
 */
async function waitActorHome(page, who, address, timeout = 90000) {
  const until = Date.now() + timeout;
  for (;;) {
    const { known, place, laid } = await page.evaluate(actorHomeInPage, who);
    if (laid) return;
    if (!known) throw new Error(`no character ${who.id}`);
    if (!place) throw new Error(`${who.id} has no home at a place`);
    if (Date.now() >= until)
      throw new Error(`${who.id} lives at ${place}, which is not laid out at the address "${address}": give the address of its land`);
    await page.waitForTimeout(500);
  }
}

/**
 * Finds the anchor of a character's first home at a place in `window[debug]` and moves the visitor beside them so their figure raises.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string }} arg
 * @returns {{ x: number, z: number }}
 */
function locateActorHomeInPage({ debug, id }) {
  const app = window[debug];
  const home = [].concat(app.actors[id].def.home).find(one => one.at);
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
 * Poses the inspect camera at `(turn, distance, look)` relative to an actor's height and facing. The height is from
 * the ground they stand on to their crown, told by the head bone: a figure drawn once may have let its points go, and what it holds up
 * is no part of its height.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, id: string, turn: number, distance: number, look: number, hour: number }} arg
 * @returns {{ tall: number }}
 */
function posePersonViewInPage({ debug, id, turn, distance, look, hour }) {
  const app = window[debug];
  const { THREE, camera } = app;
  const { group: g, head } = app.actors[id];
  head.updateWorldMatrix(true, false);
  const crown = head.localToWorld(new THREE.Vector3(0, 0.25, 0));
  const tall = crown.y - g.position.y;
  const facing = g.rotation.y + turn;
  const aim = new THREE.Vector3(g.position.x, g.position.y + tall * look, g.position.z);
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
function positionCrowdLookInPage({ debug, kind, member, hour, metres, fov, hideSelectors }) {
  const app = window[debug];
  const inCompany = typeof member === 'string';
  const first = (g, i, list) => g.group && list.findIndex(o => o.group === g.group) === i;
  const nth = inCompany ? +member.slice('company'.length) || 0 : 0;
  const crowd = app.crowds.find(c => c.kind === kind && (inCompany ? c.list.filter(first).length > nth : c.list.length > member));
  const index = inCompany ? crowd.list.indexOf(crowd.list.filter(first)[nth]) : member;
  const who = crowd.list[index];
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
  app.placePlayer(x, z, Math.atan2(x - mx, z - mz)); // yaw 0 looks along -z
  if (fov) {
    app.camera.fov = fov;
    app.state.baseFov = fov;
    app.camera.updateProjectionMatrix();
  }
  return {
    members: crowd.list.length,
    crowd: app.crowds.indexOf(crowd),
    index,
    group: crowd.list.filter(g => g.group && g.group === who.group).map(g => +g.s.toFixed(2)),
    at: [mx, mz].map(v => +v.toFixed(1)),
    looks: crowd.list
      .slice(0, 40)
      .map(p => p.look)
      .join(','),
  };
}

/**
 * Stands the visitor beside the way of a crowd's member, `metres` to its side and a little ahead of where it walks now.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, crowd: number, index: number, metres: number }} arg
 * @returns {{ at: number[], speed: number }} Where the member is.
 */
function standBesideWalkerInPage({ debug, crowd, index, metres }) {
  const app = window[debug];
  const g = app.crowds[crowd].list[index];
  const x = g.gx,
    z = g.gz,
    fx = Math.sin(g.dir),
    fz = Math.cos(g.dir);
  const px = x + fx * 1.6 - fz * metres,
    pz = z + fz * 1.6 + fx * metres;
  app.placePlayer(px, pz, Math.atan2(px - x - fx * 1.2, pz - z - fz * 1.2)); // yaw 0 looks along -z
  return { at: [+x.toFixed(1), +z.toFixed(1)], dir: +g.dir.toFixed(2) };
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
 * @param {string} [options.defaultAddress=''] The address opened when the command line names none: one of the land they live on.
 * @param {Array} [options.views=PERSON_LOOK_VIEWS]
 * @returns {Promise<{ id: string, files: string[] }>}
 */
async function runPersonLook(driver, { argv = [], defaultId = '', defaultAddress = '', views = PERSON_LOOK_VIEWS } = {}) {
  const { name, id, hour, width, height, address } = parsePersonLookArgs(argv, { defaultId, defaultAddress });
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width, height } });
  await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(2000);
  await page.addStyleTag({ content: `${INFO_CARD_PARTS.card}, #keys, .card { display: none !important; }` });
  try {
    await waitActorHome(page, { debug, id }, address);
  } catch (error) {
    await driver.closeBrowser(browser);
    throw error;
  }
  const at = await page.evaluate(locateActorHomeInPage, { debug, id });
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
 * Waits until the world has gone on for `seconds` of its own clock, which stands still while a place is still loading.
 *
 * @param {object} page
 * @param {string} debug The page contract's name.
 * @param {number} seconds
 */
async function playFor(page, debug, seconds) {
  const from = await page.evaluate(d => window[d].state.elapsed, debug);
  await page.waitForFunction(([d, until]) => window[d].state.elapsed >= until, [debug, from + seconds], { timeout: 180000, polling: 100 });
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
  const { name, address, kind, member, hour, metres, width, height, fov, frames, gap } = parseCrowdLookArgs(argv);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width, height } });
  await driver.applyStorage(page, { quality: 'high', muted: '1' });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => (m.type() === 'error' || /WebGL|INVALID/.test(m.text())) && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
  await playFor(page, debug, 2.5);
  const info = await page.evaluate(positionCrowdLookInPage, { debug, kind, member, hour, metres, fov, hideSelectors: HUD_SELECTORS });
  console.log(JSON.stringify(info));
  await playFor(page, debug, 6);
  const file = `${driver.OUT}/${name}.jpg`;
  if (frames > 1) {
    const beside = { debug, crowd: info.crowd, index: info.index, metres };
    console.log(JSON.stringify(await page.evaluate(standBesideWalkerInPage, beside)));
    await playFor(page, debug, 0.7);
    console.log(JSON.stringify(await page.evaluate(standBesideWalkerInPage, beside)));
    const tiles = [];
    for (let i = 0; i < frames; i++) {
      const t = await page.evaluate(d => window[d].state.elapsed, debug);
      tiles.push({ image: (await page.screenshot({ type: 'jpeg', quality: 86 })).toString('base64'), label: `${name} ${t.toFixed(2)} s` });
      await page.waitForTimeout(gap * 1000);
    }
    await writeContactSheet(browser, tiles, file, { columns: 3, cellWidth: 640, cellHeight: Math.round((640 * height) / width) });
  } else await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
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
    [debug, HUD_SELECTORS],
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
  actorHomeInPage,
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
  standBesideWalkerInPage,
  waitActorHome,
  waitActorNearBuiltInPage,
};
