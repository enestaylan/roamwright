// Generic close-up animal inspector built on a Roamwright page driver (`page-driver.cjs`),
// scene playback helpers (`scene-run.cjs`), and contact sheets (`contact-sheet.cjs`).
//
// Opens a world at configured places or scenes where each animal kind lives, raises nearby
// herds and figures at once rather than waiting for streaming, freezes daylight, and takes
// eye-height side, front, and three-quarter close-ups — plus optional scene beat captures.
'use strict';
const fs = require('fs');
const path = require('path');
const { keepArraysInPage } = require('./geometry-hash.cjs');
const { slugify } = require('./stills.cjs');
const { writeContactSheet } = require('./contact-sheet.cjs');
const { readyPageForSceneInPage, seekSceneInPage, startSceneInPage, waitSceneReady } = require('./scene-run.cjs');

const DEFAULT_VIEWS = ['side', 'front', 'three'];
const DEFAULT_HOUR = 0.42; // clear late-morning sun for crisp ear and fur shading
const DEFAULT_WIDTH = 1200;
const DEFAULT_HEIGHT = 900;
const DEFAULT_FOV = 34;

const VALUE_FLAGS = {
  '--scene': (out, v) => (out.scene = v),
  '--at': (out, v) => (out.at = Number(v)),
  '--actor': (out, v) => (out.actor = v),
  '--hour': (out, v) => {
    out.hour = Number(v);
    out.hourExplicit = true;
  },
  '--prefix': (out, v) => (out.prefix = v),
  '--width': (out, v) => (out.width = Number(v)),
  '--height': (out, v) => (out.height = Number(v)),
  '--views': (out, v) =>
    (out.views = v
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)),
};

/**
 * Parses CLI arguments for a world's `beasts-near` wrapper.
 *
 * @param {string[]} argv Raw CLI arguments (excluding `node` and script path).
 * @returns {object}
 */
function parseBeastsNearArgs(argv) {
  const out = {
    kinds: [],
    scene: '',
    at: null,
    actor: '',
    hour: DEFAULT_HOUR,
    hourExplicit: false,
    prefix: 'beasts-near',
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    views: DEFAULT_VIEWS.slice(),
    sheet: false,
    beatOnly: false,
    list: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--sheet') out.sheet = true;
    else if (arg === '--beat-only') out.beatOnly = true;
    else if (arg === '--list') out.list = true;
    else if (!arg.startsWith('--')) out.kinds.push(arg);
    else {
      const eq = arg.indexOf('=');
      const flag = eq >= 0 ? arg.slice(0, eq) : arg;
      const apply = VALUE_FLAGS[flag];
      if (!apply) throw new Error(`Unknown option: ${arg}`);
      if (eq < 0 && i + 1 >= argv.length) throw new Error(`Missing value for ${flag}`);
      apply(out, eq >= 0 ? arg.slice(eq + 1) : argv[++i]);
    }
  }
  return out;
}

/**
 * Computes camera position, look-at target, and vertical FOV for a close-up eye-height view
 * (`side`, `front`, or `three`) around a framed animal, picking the sunlit lateral side.
 *
 * @param {object} target Framed beast geometry (`{ origin, minY, height, length, yaw, head, headFocus, zoom }`).
 * @param {'side'|'front'|'three'} view Requested camera angle.
 * @param {number[]|null} [sunDir] Optional unit vector toward the sun `[x, y, z]`.
 * @returns {{ pos: number[], aim: number[], fov: number }}
 */
function frameBeastView(target, view, sunDir = null) {
  const height = Math.max(0.15, target.height);
  const length = Math.max(height * 0.9, target.length || height * 1.25);
  const yaw = target.yaw || 0;
  const fx = Math.sin(yaw),
    fz = Math.cos(yaw);
  // Three.js Y-rotation maps local +x to (cos yaw, 0, -sin yaw).
  const rx = Math.cos(yaw),
    rz = -Math.sin(yaw);
  const sideSign = sunDir && sunDir.length >= 3 && rx * sunDir[0] + rz * sunDir[2] < 0 ? -1 : 1;
  const head = target.head || [target.origin[0] + fx * length * 0.28, target.minY + height * 0.78, target.origin[2] + fz * length * 0.28];
  const body = [target.origin[0] + fx * length * 0.1, target.minY + height * 0.6, target.origin[2] + fz * length * 0.1];
  const zoom = target.zoom || 1;

  if (view === 'front' || view === 'three') {
    const isFront = view === 'front';
    const dist = Math.max(isFront ? 0.32 : 0.36, height * (isFront ? 1.32 : 1.48) * zoom);
    const angle = sideSign * (isFront ? 0.1 : 0.68);
    const dx = fx * Math.cos(angle) + rx * Math.sin(angle);
    const dz = fz * Math.cos(angle) + rz * Math.sin(angle);
    const back = isFront ? 0 : length * 0.05;
    const aim = [head[0] - fx * back, head[1] + height * (isFront ? 0.03 : 0.02), head[2] - fz * back];
    return { pos: [aim[0] + dx * dist, aim[1] + height * (isFront ? 0.04 : 0.06), aim[2] + dz * dist], aim, fov: DEFAULT_FOV };
  }
  const dist = Math.max(0.45, Math.max(height * 1.75, length * 1.05) * zoom);
  const aim = target.headFocus
    ? [head[0] - fx * length * 0.08, head[1] - height * 0.04, head[2] - fz * length * 0.08]
    : [body[0], body[1] + height * 0.04, body[2]];
  return { pos: [aim[0] + rx * sideSign * dist, aim[1] + height * 0.03, aim[2] + rz * sideSign * dist], aim, fov: DEFAULT_FOV };
}

/**
 * Finds a herd matching `build` on the active space and teleports the visitor beside one member
 * so streaming orders and raises the herd at once. The hour is set first: a herd keeps a daily round, and one found at another
 * hour has walked off by the time it is drawn. Passed to `page.evaluate`.
 *
 * @param {{ debug: string, build: string, coat?: string, member?: number, hour: number }} arg
 */
function locateHerdBeastInPage({ debug, build, coat = '', member = 0, hour }) {
  const app = window[debug];
  app.env.flow = false;
  app.env.time = hour;
  app.step?.(0.02);
  const spaceId = app.space?.id;
  const crowds = (app.crowds || []).filter(
    c =>
      c.space === spaceId &&
      c.beasts &&
      c.beasts.input?.build === build &&
      (!coat || c.beasts.input?.coat === coat || c.beasts.input?.look?.breed === coat) &&
      c.list?.length > 0,
  );
  if (!crowds.length) return null;
  const cp = app.camera.position;
  crowds.sort((a, b) => Math.hypot(a.cx - cp.x, a.cz - cp.z) - Math.hypot(b.cx - cp.x, b.cz - cp.z));
  const crowd = crowds[0];
  const idx = Math.min(member, crowd.list.length - 1);
  const g = crowd.list[idx];
  const x = Number.isFinite(g.gx) ? g.gx : (g.legs?.[0]?.x0 ?? g.ax ?? crowd.cx);
  const z = Number.isFinite(g.gz) ? g.gz : (g.legs?.[0]?.z0 ?? g.az ?? crowd.cz);
  if (app.state.fly) app.setFly(false);
  app.holdQuality?.(true);
  app.state.mode = 'play';
  app.placePlayer(x + 2.5, z + 2.5, Math.atan2(-2.5, -2.5));
  const y = app.space.ground(x, z);
  app.camera.position.set(x + 2.5, y + 1.2, z + 2.5);
  app.camera.lookAt(x, y + 0.5, z);
  return { crowdIndex: app.crowds.indexOf(crowd), memberIndex: idx, x, z, total: crowd.list.length };
}

/**
 * Freezes a raised herd beast in LOD 0 at the requested hour and returns its world bounds and heading.
 * Passed to `page.evaluate`.
 *
 * @param {{ debug: string, crowdIndex: number, memberIndex: number, hour: number }} arg
 */
function settleHerdBeastInPage({ debug, crowdIndex, memberIndex, hour }) {
  const app = window[debug];
  const crowd = app.crowds[crowdIndex];
  if (!crowd?.herd) return null;
  app.env.flow = false;
  app.env.override = -1;
  app.env.ovTarget = -1;
  app.env.goal = -1;
  app.env.time = hour;
  app.holdQuality?.(true);
  app.state.mode = 'inspect';
  app.state.debug = false;
  const g = crowd.list[memberIndex];
  let approxX, approxZ, approxY;
  app.state.measuring = true;
  // A herd gives its finest skins to the nearest of the frame before, and a beast says where it is only once it has been drawn: a few
  // steps, the camera following it, settle both.
  for (let i = 0; i < 4; i++) {
    approxX = Number.isFinite(g.gx) ? g.gx : (g.legs?.[0]?.x0 ?? g.ax);
    approxZ = Number.isFinite(g.gz) ? g.gz : (g.legs?.[0]?.z0 ?? g.az);
    approxY = Number.isFinite(g.gy) ? g.gy : app.space.ground(approxX, approxZ);
    app.camera.position.set(approxX + 1.8, approxY + 0.9, approxZ + 1.8);
    app.camera.lookAt(approxX, approxY + 0.45, approxZ);
    app.step?.(0.02);
  }

  const sampleMesh = crowd.herd.all?.[0];
  if (!sampleMesh?.geometry) return null;
  const geo = sampleMesh.geometry;
  if (!geo.boundingBox) {
    // measured from the numbers kept for it (keepArraysInPage): the page lets go of its own once the card has them
    const at = geo.attributes.position,
      store = at.data ?? at,
      own = store.array;
    store.array = own ?? window.arrayOf?.(at);
    geo.computeBoundingBox();
    store.array = own;
  }
  const bb = geo.boundingBox;
  const s = g.s || 1;
  const x = Number.isFinite(g.gx) ? g.gx : approxX;
  const z = Number.isFinite(g.gz) ? g.gz : approxZ;
  const y = Number.isFinite(g.gy) ? g.gy : app.space.ground(x, z);
  const yaw = Number.isFinite(g.dir) ? g.dir : g.pathYaw || 0;
  const height = (bb.max.y - bb.min.y) * s;
  const length = (bb.max.z - bb.min.z) * s;
  const fx = Math.sin(yaw),
    fz = Math.cos(yaw);
  // Herd animals frequently rest sitting or sniffing lower than peak height; aim at 62% of peak height.
  const head = [x + fx * bb.max.z * s * 0.65, y + (bb.min.y + (bb.max.y - bb.min.y) * 0.62) * s, z + fz * bb.max.z * s * 0.65];
  const sun = app.env?.sunDir ? [app.env.sunDir.x, app.env.sunDir.y, app.env.sunDir.z] : null;
  return { origin: [x, y, z], minY: y + bb.min.y * s, height, length, yaw, head, sun };
}

/**
 * Freezes a raised scene or world actor in near LOD at the requested daylight hour and extracts
 * its world bounding box, head bone position (when rigged), and facing yaw. Passed to `page.evaluate`.
 *
 * @param {{ debug: string, actorId: string, hour: number | null }} arg
 */
// When a scene's script first shows an actor (a `[seconds, 'show', actorId]` step of its `steps`), or null if it never does.
function sceneShowTimeInPage({ debug, actorId }) {
  const ev = window[debug].director.ev;
  const step = (ev?.steps || ev?.script || []).find(s => Array.isArray(s) && s[1] === 'show' && s[2] === actorId);
  return step ? step[0] : null;
}

function settleActorInPage({ debug, actorId, hour }) {
  const app = window[debug];
  const a = app.actors?.[actorId];
  if (!a?.group) return null;
  // An actor a scene has not shown yet stands where it was built (the world's origin, under the land): nothing real to frame.
  if (a.active === false) return { hidden: true };
  const { THREE } = app;
  if (app.director) app.director.paused = true;
  app.env.flow = false;
  if (Number.isFinite(hour)) {
    // Active scenes lock the sky through env.override; clear it so the requested daylight hour takes effect.
    app.env.override = -1;
    app.env.ovTarget = -1;
    app.env.goal = -1;
    app.env.time = hour;
  }
  app.holdQuality?.(true);
  app.state.mode = 'inspect';
  app.state.debug = false;
  app.state.measuring = true;
  if (typeof app.step === 'function') {
    app.step(0.05);
    app.step(0.05);
  }
  if (a.hi) a.hi.visible = true;
  if (a.lo) a.lo.visible = false;
  a.group.visible = true;
  a.group.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(a.group);
  const height = Math.max(0.12, box.max.y - box.min.y);
  const length = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
  const yaw = Number.isFinite(a.group.rotation?.y) ? a.group.rotation.y : a.yaw || 0;
  let head = null;
  // Quadruped head bone is index 5 (motion/animals/quadruped-rig.js BONE.head); read its exact world position when present.
  const headBone = a.rig?.bones?.[5];
  if (headBone) {
    const v = new THREE.Vector3();
    headBone.getWorldPosition(v);
    head = [v.x, v.y, v.z];
  }
  const sun = app.env?.sunDir ? [app.env.sunDir.x, app.env.sunDir.y, app.env.sunDir.z] : null;
  return { origin: [a.group.position.x, a.group.position.y, a.group.position.z], minY: box.min.y, height, length, yaw, head, sun };
}

/**
 * Positions the camera for one close-up frame and draws twice so TAA/exposure settle while frozen.
 * Passed to `page.evaluate`.
 *
 * @param {{ debug: string, pos: number[], aim: number[], fov: number }} arg
 */
function poseCameraAndDrawInPage({ debug, pos, aim, fov }) {
  const app = window[debug];
  app.state.mode = 'inspect';
  app.camera.fov = fov;
  app.camera.updateProjectionMatrix();
  app.camera.position.set(pos[0], pos[1], pos[2]);
  app.camera.lookAt(aim[0], aim[1], aim[2]);
  app.camera.updateMatrixWorld(true);
  if (typeof app.draw === 'function') {
    app.draw();
    app.draw();
  }
}

async function playSceneToBeat(page, driver, id, targetAt) {
  await page.evaluate(readyPageForSceneInPage, { debug: driver.contract, keepHud: false, clearMeasuring: true });
  await page.evaluate(startSceneInPage, { debug: driver.contract, id });
  if (!(await waitSceneReady(page, driver.contract))) throw new Error(`Scene ${id} failed to prepare`);
  await page.evaluate(seekSceneInPage, { debug: driver.contract, targetSeconds: targetAt, settleSeconds: 0.5, flushMs: 80 });
  await page.waitForFunction(
    ([d, t]) => {
      const dir = window[d].director;
      return !dir.ev || dir.ending || dir.t >= t;
    },
    [driver.contract, targetAt],
    { timeout: 60000 },
  );
}

async function captureTargetViews(page, driver, target, { stem, views, headFocus = true, zoom = 1, tiles = null }) {
  const framed = { ...target, headFocus, zoom };
  const files = [];
  for (const view of views) {
    const shot = frameBeastView(framed, view, target.sun);
    await page.evaluate(poseCameraAndDrawInPage, { debug: driver.contract, ...shot });
    await page.waitForTimeout(120);
    const filename = `${stem}-${view}.jpg`;
    const filePath = path.join(driver.OUT, filename);
    const buf = await page.screenshot({ path: filePath, type: 'jpeg', quality: 90 });
    console.log('saved', filename, JSON.stringify({ view, height: +target.height.toFixed(2) }));
    files.push(filePath);
    if (tiles) tiles.push({ image: buf.toString('base64'), label: `${stem} · ${view}` });
  }
  return files;
}

/**
 * Runs close-up animal inspections for configured kind specs and/or an explicit scene beat.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} config
 * @param {Record<string, object>} config.catalog World-specific animal kind presets (`herd` or `scene`).
 * @param {string[]} [config.defaultKinds] Kinds captured when none are passed on the CLI.
 * @param {(scene: object) => string} [config.routeForScene] Maps a scene catalog entry to its route address.
 * @param {string[]} [config.argv=process.argv.slice(2)] CLI arguments.
 */
async function runBeastsNear(
  driver,
  { catalog, defaultKinds = Object.keys(catalog), routeForScene = () => '', argv = process.argv.slice(2) },
) {
  const opts = parseBeastsNearArgs(argv);
  if (opts.list) {
    console.log('Available kinds:', Object.keys(catalog).join(', '));
    return [];
  }
  fs.mkdirSync(driver.OUT, { recursive: true });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const saved = [];
  const tiles = opts.sheet ? [] : null;
  try {
    const ctx = await browser.newContext({ viewport: { width: opts.width, height: opts.height } });
    await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
    const openPage = async address => {
      const page = await ctx.newPage();
      await page.addInitScript(keepArraysInPage);
      page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
      page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
      await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
      await page.waitForTimeout(1200);
      await page.addStyleTag({ content: `body > *:not(${driver.canvasSelector || '#c'}):not(canvas) { display: none !important; }` });
      return page;
    };

    if (opts.scene) {
      let page = await openPage('');
      const meta = await page.evaluate(
        ([d, id]) => {
          const ev = window[d].scenes.find(e => e.id === id || e.label === id);
          return ev ? { id: ev.id, group: ev.group, space: ev.space, dur: ev.duration, cast: ev.cast } : null;
        },
        [driver.contract, opts.scene],
      );
      if (!meta) throw new Error(`Unknown scene id: ${opts.scene}`);
      const address = routeForScene(meta);
      if (address) {
        await page.close();
        page = await openPage(address);
      }
      const targetAt = Number.isFinite(opts.at) ? opts.at : Math.min(10, (meta.dur || 20) * 0.35);
      await playSceneToBeat(page, driver, meta.id, targetAt);
      await page.evaluate(
        ([d, hour, explicit]) => {
          const app = window[d];
          app.director.paused = true;
          app.state.measuring = true;
          app.env.flow = false;
          if (explicit) {
            app.env.override = -1;
            app.env.ovTarget = -1;
            app.env.goal = -1;
            app.env.time = hour;
            if (typeof app.step === 'function') app.step(0.05);
          }
          if (typeof app.draw === 'function') {
            app.draw();
            app.draw();
          }
        },
        [driver.contract, opts.hour, opts.hourExplicit],
      );
      const beatName = `${opts.prefix}-scene-${slugify(meta.id)}-${Math.round(targetAt)}s.jpg`;
      const beatPath = path.join(driver.OUT, beatName);
      const beatBuf = await page.screenshot({ path: beatPath, type: 'jpeg', quality: 90 });
      console.log('saved', beatName);
      saved.push(beatPath);
      if (tiles) tiles.push({ image: beatBuf.toString('base64'), label: `${meta.id} @ ${targetAt}s` });

      if (!opts.beatOnly) {
        const actorId =
          opts.actor ||
          (await page.evaluate(
            ([d, castIds]) => {
              const actors = window[d].actors || {};
              return castIds.find(id => actors[id]?.active && actors[id]?.def?.look?.kind === 'hound') || '';
            },
            [driver.contract, meta.cast],
          ));
        if (actorId) {
          const target = await page.evaluate(settleActorInPage, {
            debug: driver.contract,
            actorId,
            hour: opts.hourExplicit ? opts.hour : null,
          });
          if (target?.hidden) {
            const shownAt = await page.evaluate(sceneShowTimeInPage, { debug: driver.contract, actorId });
            throw new Error(
              `${actorId} is not shown at ${targetAt}s of ${meta.id}` +
                (Number.isFinite(shownAt) ? `: it comes on at ${shownAt}s, so ask --at ${Math.ceil(shownAt + 1)} or later` : ''),
            );
          }
          if (target) {
            saved.push(
              ...(await captureTargetViews(page, driver, target, {
                stem: `${opts.prefix}-${slugify(meta.id)}-${slugify(actorId)}`,
                views: opts.views,
                headFocus: true,
                tiles,
              })),
            );
          }
        }
      }
      await page.close();
    }

    const selected = opts.kinds.length ? (opts.kinds.includes('all') ? Object.keys(catalog) : opts.kinds) : opts.scene ? [] : defaultKinds;
    for (const kind of selected) {
      const spec = catalog[kind];
      if (!spec) throw new Error(`Unknown kind '${kind}'. Available: ${Object.keys(catalog).join(', ')}`);
      const page = await openPage(spec.address || '');
      try {
        let target = null;
        if (spec.type === 'herd') {
          const found = await page.evaluate(locateHerdBeastInPage, {
            debug: driver.contract,
            build: spec.build,
            coat: spec.coat || '',
            member: spec.member || 0,
            hour: opts.hour,
          });
          if (!found) throw new Error(`No '${spec.build}' herd found at '${spec.address || '/'}'`);
          await page.waitForFunction(
            ([d, ci]) => Boolean(window[d].crowds?.[ci]?.herd?.all?.some(m => m.parent?.visible)),
            [driver.contract, found.crowdIndex],
            { timeout: 60000 },
          );
          await page.waitForTimeout(300);
          target = await page.evaluate(settleHerdBeastInPage, {
            debug: driver.contract,
            crowdIndex: found.crowdIndex,
            memberIndex: found.memberIndex,
            hour: opts.hour,
          });
        } else if (spec.type === 'scene') {
          if (spec.lookOverride) {
            await page.evaluate(
              ([d, actorId, override]) => {
                const a = window[d].actors?.[actorId];
                if (a && !a.built && a.def?.look) a.def = { ...a.def, look: { ...a.def.look, ...override } };
              },
              [driver.contract, spec.actor, spec.lookOverride],
            );
          }
          await playSceneToBeat(page, driver, spec.scene, spec.at);
          target = await page.evaluate(settleActorInPage, { debug: driver.contract, actorId: spec.actor, hour: opts.hour });
        } else {
          throw new Error(`Unsupported kind spec type '${spec.type}' for '${kind}'`);
        }
        if (!target) throw new Error(`Failed to frame '${kind}'`);
        saved.push(
          ...(await captureTargetViews(page, driver, target, {
            stem: `${opts.prefix}-${slugify(kind)}`,
            views: opts.views,
            headFocus: spec.headFocus !== false,
            zoom: spec.zoom || 1,
            tiles,
          })),
        );
      } finally {
        await page.close();
      }
    }

    if (tiles && tiles.length) {
      const sheetName = `${opts.prefix}-sheet.jpg`;
      const sheetPath = path.join(driver.OUT, sheetName);
      await writeContactSheet(browser, tiles, sheetPath, {
        columns: Math.min(3, Math.max(1, opts.views.length)),
        cellWidth: 640,
        cellHeight: 480,
      });
      console.log('saved', sheetName);
      saved.push(sheetPath);
    }
  } finally {
    await driver.closeBrowser(browser);
  }
  return saved;
}

module.exports = {
  DEFAULT_FOV,
  DEFAULT_HOUR,
  DEFAULT_VIEWS,
  frameBeastView,
  locateHerdBeastInPage,
  parseBeastsNearArgs,
  poseCameraAndDrawInPage,
  runBeastsNear,
  sceneShowTimeInPage,
  settleActorInPage,
  settleHerdBeastInPage,
};
