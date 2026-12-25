// A beast of a herd filmed frame by frame as it walks: the clock goes on by one sixtieth for every still, so nothing is missed between them.
//   <name> <address> <build>[@metres] [<name> <address> <build> ...] [--frames=60] [--metres=6] [--hour=0.42] [--after=0.4] [--size=960x540] [--every=1] [--columns=4]
// It goes to that build's nearest herd, waits until one of its beasts has set off and walked for `after` seconds, stands beside its way,
// `metres` off, and saves <OUT>/<name>-000.jpg and on, every `every`th of them on one sheet, <OUT>/<name>-strip.jpg. It prints the draw
// calls and the triangles of a frame, and how the beast went. With a second build to hold it against (the caller's `other`, its
// address), the same is filmed there from the same second, <name>-other-000.jpg, and stands above on the sheet.
'use strict';
const path = require('node:path');
const { writeContactSheet } = require('./contact-sheet.cjs');

const DEFAULTS = { frames: 60, metres: 6, hour: 0.42, after: 0.4, size: '960x540', every: 1, columns: 4, fov: 35 },
  STEP = 1 / 60;

/**
 * @param {string[]} [argv=[]]
 * @returns {object[]} One film for every name, address and build: those three and the options, numbers as numbers.
 */
function parseHerdWalkArgs(argv = []) {
  const words = argv.filter(arg => !arg.startsWith('--')),
    options = { ...DEFAULTS },
    films = [];
  for (const arg of argv.filter(arg => arg.startsWith('--'))) {
    const [flag, value] = arg.slice(2).split('=');
    if (!(flag in DEFAULTS) || value === undefined) throw new Error(`Unknown option: ${arg}`);
    options[flag] = flag === 'size' ? value : +value;
  }
  if (!words.length || words.length % 3) throw new Error('give a name, an address and a build for each film');
  for (let i = 0; i < words.length; i += 3) {
    const [build, metres] = words[i + 2].split('@');
    films.push({ ...options, name: words[i], address: words[i + 1], build, metres: +metres || options.metres });
  }
  return films;
}

/** Finds the herd nearest the camera and brings the visitor to it. Passed to `page.evaluate`. */
function goToHerdInPage({ debug, build, hour }) {
  const app = window[debug];
  app.state.elapsed = 1000; // the same second in every build it is held against
  Object.assign(app.env, { flow: false, override: -1, ovTarget: -1, goal: -1, time: hour });
  app.step?.(0.02);
  const at = app.camera.position,
    far = c => Math.hypot(c.cx - at.x, c.cz - at.z),
    herds = app.crowds
      .filter(c => c.space === app.space.id && c.beasts?.input.build === build && c.list.length)
      .sort((a, b) => far(a) - far(b));
  if (!herds.length) return null;
  const [crowd] = herds,
    g = crowd.list[0],
    x = Number.isFinite(g.gx) ? g.gx : g.ax,
    z = Number.isFinite(g.gz) ? g.gz : g.az;
  if (app.state.fly) app.setFly(false);
  app.holdQuality?.(true);
  app.state.mode = 'play';
  app.placePlayer(x + 2.5, z + 2.5, Math.atan2(-2.5, -2.5));
  app.camera.position.set(x + 2.5, app.space.ground(x, z) + 1.2, z + 2.5);
  app.camera.lookAt(x, app.space.ground(x, z) + 0.5, z);
  return { crowd: app.crowds.indexOf(crowd), beasts: crowd.list.length, at: [x, z].map(Math.round) };
}

/** What stands between a herd and its being drawn. Passed to `page.evaluate`. */
function whyNotRaisedInPage([debug, crowd]) {
  const app = window[debug],
    c = app.crowds[crowd],
    at = app.camera.position;
  return {
    away: Math.round(Math.hypot(at.x - c.cx, at.z - c.cz)),
    range: c.range,
    here: c.space === app.space.id,
    ordered: c.beasts.cast?.ordered,
    cast: !!c.beasts.cast?.poses,
    raised: !!c.herd,
    inScene: !!c.herd?.all.some(mesh => mesh.parent),
    mode: app.state.mode,
  };
}

/**
 * Lets the world go on until a beast has set off and still walks `after` seconds later, by what is seen of it and not by its timetable:
 * null when none does in two minutes. Passed to `page.evaluate`.
 */
function nextWalkerInPage({ debug, crowd, after }) {
  const app = window[debug],
    { list } = app.crowds[crowd],
    step = 0.1,
    been = list.map(() => ({ x: NaN, z: NaN, walked: NaN })); // where each was, and the seconds it has walked without a halt
  app.state.measuring = true;
  for (let t = 0; t < 120; t += step) {
    app.step(step);
    for (let member = 0; member < list.length; member++) {
      const g = list[member],
        was = been[member],
        dx = g.gx - was.x,
        dz = g.gz - was.z,
        pace = Math.hypot(dx, dz) / step;
      was.x = g.gx;
      was.z = g.gz;
      if (pace < 0.02) was.walked = 0;
      else if (pace < 20)
        was.walked += step; // one first seen on its way counts only from its next halt
      else was.walked = NaN;
      if (was.walked >= after && pace > 0.15) return { member, waited: t, pace, dir: Math.atan2(dx, dz) };
    }
  }
  return null;
}

/** Where to stand beside the way the beast is about to go, and what to look at. Passed to `page.evaluate`. */
function besideInPage({ debug, crowd, member, dir, metres, along }) {
  const app = window[debug],
    g = app.crowds[crowd].list[member],
    sun = app.env.sunDir,
    ahead = [Math.sin(dir), Math.cos(dir)],
    side = sun && ahead[1] * sun.x - ahead[0] * sun.z < 0 ? -1 : 1,
    x = g.gx + (ahead[0] * along) / 2,
    z = g.gz + (ahead[1] * along) / 2,
    eyeX = x + ahead[1] * side * metres,
    eyeZ = z - ahead[0] * side * metres;
  return { eye: [eyeX, app.space.ground(eyeX, eyeZ) + 1.5, eyeZ], aim: [x, app.space.ground(x, z) + 1, z] };
}

/** Goes on by so many seconds and, with a `view`, draws from it. Passed to `page.evaluate`. */
function stepInPage([debug, seconds, view, crowd, member]) {
  const app = window[debug],
    { info } = app.renderer,
    resets = info.autoReset;
  app.state.measuring = true;
  if (view) app.state.mode = 'inspect';
  app.step(seconds);
  if (!view) return null;
  // the page may have its own wish for the camera: it is put back for every still
  app.camera.fov = view.fov;
  app.camera.updateProjectionMatrix();
  app.camera.position.set(...view.eye);
  app.camera.lookAt(...view.aim);
  app.camera.updateMatrixWorld(true);
  info.autoReset = false;
  info.reset();
  app.draw();
  info.autoReset = resets;
  const herds = app.crowds.flatMap(c => c.herd?.all ?? []),
    beast = app.crowds[crowd]?.list[member],
    seen =
      beast &&
      app.camera.position
        .clone()
        .set(beast.gx, beast.gy + 0.4, beast.gz)
        .project(app.camera);
  return {
    beast: beast && {
      at: [beast.gx, beast.gz],
      level: beast.lod,
      ...(beast.step && { share: beast.step.share, phase: beast.step.phase, head: beast.step.head }),
      inPicture: Math.abs(seen.x) < 1 && Math.abs(seen.y) < 1 && seen.z < 1,
    },
    calls: info.render.calls,
    triangles: info.render.triangles,
    herdMeshes: herds.length,
    herdMeshesDrawn: herds.filter(mesh => mesh.visible && mesh.parent && mesh.count).length,
  };
}

// What the followed beast did, every fifth still: millimetres gone since the still before, and its share and phase of a stride where the build
// has them. A film whose beast is not in the picture, or stands, shows nothing of its walk.
function wayOf(went) {
  const gone = went.map(({ at }, i) => (i ? 1000 * Math.hypot(at[0] - went[i - 1].at[0], at[1] - went[i - 1].at[1]) : 0)),
    told = went.map((one, i) => [gone[i].toFixed(0), one.share?.toFixed(2) ?? '-', one.phase?.toFixed(2) ?? '-'].join('/'));
  return `${(gone.reduce((a, b) => a + b, 0) / 1000).toFixed(2)} m, in the picture in ${went.filter(one => one.inPicture).length} of ${went.length} stills; mm/share/phase ${told.filter((_, i) => i % 5 === 0).join(' ')}`;
}

// Films the beast in one build: its frames' files and a tile for the sheet from every `every`th.
async function film(browser, driver, url, name, { build, frames, metres, hour, after, size, every, fov }) {
  const [width, height] = size.split('x').map(Number),
    debug = driver.contract,
    page = await browser.newPage({ viewport: { width, height } });
  await driver.applyStorage(page, { quality: 'high', muted: '1' });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => (m.type() === 'error' || /WebGL|INVALID/.test(m.text())) && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, url, { titledMs: 600000 });
  await page.addStyleTag({
    content: `body * { visibility: hidden !important } ${driver.canvasSelector} { visibility: visible !important }`,
  });
  // a place's herds may be laid out only after it is first shown, and an arrival's flight takes the visitor away again: gone to until drawn
  let found = null,
    drawn = false;
  for (let i = 0; !drawn && i < 120; i++) {
    found = await page.evaluate(goToHerdInPage, { debug, build, hour });
    await page.waitForTimeout(2000);
    drawn =
      !!found &&
      (await page.evaluate(([d, c]) => !!window[d].crowds[c].herd?.all.some(mesh => mesh.parent?.visible), [debug, found.crowd]));
  }
  if (!found) throw new Error(`no herd of '${build}' at ${url}`);
  if (!drawn) {
    const why = await page.evaluate(whyNotRaisedInPage, [debug, found.crowd]);
    throw new Error(`herd ${JSON.stringify(found)} is not raised: ${JSON.stringify(why)}`);
  }
  await page.evaluate(d => Object.assign(window[d].state, { measuring: true, elapsed: 1000 }), debug);
  const walker = await page.evaluate(nextWalkerInPage, { debug, crowd: found.crowd, after });
  if (!walker) throw new Error(`no '${build}' sets off within two minutes`);
  console.log(name, 'follows', JSON.stringify({ ...found, ...walker }));
  const along = walker.pace * frames * STEP,
    view = { fov, ...(await page.evaluate(besideInPage, { debug, ...found, ...walker, metres, along })) };
  for (let i = 0; i < 4; i++) await page.evaluate(stepInPage, [debug, 0.001, view]);
  const tiles = [];
  const went = [];
  let shown = null;
  for (let i = 0; i < frames; i++) {
    shown = await page.evaluate(stepInPage, [debug, STEP, view, found.crowd, walker.member]);
    went.push(shown.beast);
    const file = path.join(driver.OUT, `${name}-${String(i).padStart(3, '0')}.jpg`),
      shot = await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    if (i % every === 0) tiles.push({ image: shot.toString('base64'), label: `${name} ${(i * STEP).toFixed(2)} s` });
  }
  console.log(name, 'a frame:', JSON.stringify(shown));
  console.log(name, 'its way:', wayOf(went));
  await page.close();
  return tiles;
}

/**
 * Films each beast, and in a second build beside it.
 * @param {object} driver A page driver (`createPageDriver`).
 * @param {{ argv?: string[], other?: string }} [options] `other`: the second build's address.
 * @returns {Promise<string[]>} The sheets' files.
 */
async function runHerdWalk(driver, { argv = [], other = '' } = {}) {
  const films = parseHerdWalkArgs(argv),
    sheets = [],
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    for (const options of films) {
      const { name, address, size, columns } = options,
        [width, height] = size.split('x').map(Number),
        url = driver.routeUrl(address);
      try {
        const tiles = other ? await film(browser, driver, url.replace(driver.BASE, other), `${name}-other`, options) : [];
        tiles.push(...(await film(browser, driver, url, name, options)));
        const sheet = path.join(driver.OUT, `${name}-strip.jpg`);
        await writeContactSheet(browser, tiles, sheet, { columns, cellWidth: 480, cellHeight: Math.round((480 * height) / width) });
        console.log('saved', path.basename(sheet));
        sheets.push(sheet);
      } catch (error) {
        console.error('FAILED', name, error.message.slice(0, 300)); // the others are filmed all the same
        process.exitCode = 1;
      }
    }
    return sheets;
  } finally {
    await browser.close();
  }
}

module.exports = { goToHerdInPage, parseHerdWalkArgs, runHerdWalk };
