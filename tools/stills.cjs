// Generic stills, contact sheets, page evaluation, hand-placed views, phone layout checks, land sweeps, and
// scene motion strips built on top of a Roamwright page driver (`roamwright/tools/page-driver.cjs`).
//
// Each runner takes a driver created by `createPageDriver(...)` and options from the calling world's CLI wrapper,
// reading the generic page contract (`window[driver.contract]`), storage prefix, base URL, and output directory from it.
'use strict';
const fs = require('fs');
const { sheetDimensions, writeContactSheet } = require('./contact-sheet.cjs');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

// Standard heights (metres above ground) and look-ahead distances for a land render sweep.
const SWEEP_STANDS = [
  { name: 'ground', up: 1.7, reach: 900 },
  { name: 'low', up: 55, reach: 170 },
  { name: 'high', up: 260, reach: 700 },
  { name: 'top', up: 900, reach: 2300 },
];

// Cardinal look directions [label, dx, dz] for a land render sweep.
const SWEEP_QUARTERS = [
  ['N', 0, -1],
  ['E', 1, 0],
  ['S', 0, 1],
  ['W', -1, 0],
];

// Headless mobile viewport profile emulating an iPhone 14 Pro Max running Chrome.
const PHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1';

/**
 * Returns Playwright context options for headless phone emulation (landscape by default, upright when requested).
 *
 * @param {object} [options]
 * @param {boolean} [options.upright=false] True for portrait (430 x 932), false for landscape (932 x 430).
 * @param {number} [options.deviceScaleFactor=3]
 * @param {string} [options.userAgent]
 * @returns {object}
 */
function phoneContextOptions({ upright = false, deviceScaleFactor = 3, userAgent = PHONE_USER_AGENT } = {}) {
  return {
    viewport: upright ? { width: 430, height: 932 } : { width: 932, height: 430 },
    deviceScaleFactor,
    hasTouch: true,
    isMobile: true,
    userAgent,
  };
}

/**
 * Parses a `--name=value` flag from an argument list.
 *
 * @param {string[]} argv
 * @param {string} name
 * @param {string} [fallback='']
 * @returns {string}
 */
function parseOption(argv, name, fallback = '') {
  const prefix = `--${name}=`;
  const found = argv.find(arg => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

/**
 * Parses a semicolon-separated list of `x,y` tap coordinates (e.g. `'120,40;300,200'`).
 *
 * @param {string} text
 * @returns {Array<[number, number]>}
 */
function parseTaps(text) {
  if (!text) return [];
  return text
    .split(';')
    .filter(Boolean)
    .map(pair => pair.split(',').map(Number));
}

/**
 * Converts a title or identifier into a lowercase hyphenated filename slug.
 *
 * @param {string} text
 * @returns {string}
 */
function slugify(text) {
  return String(text)
    .replace(/[^a-z0-9]+/gi, '-')
    .toLowerCase();
}

/**
 * Takes one still of the page after entering the world, running an optional script first.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.name Output filename stem (saved as `<OUT>/<name>.jpg`).
 * @param {string} [options.address=''] Optional route address.
 * @param {number} [options.width=1728]
 * @param {number} [options.height=1117]
 * @param {string} [options.script=''] Optional JS expression run in the page before capture.
 * @param {string} [options.qualitySelector='quality'] Element id showing the suggested quality text.
 */
async function takeShot(driver, { name, address = '', width = 1728, height = 1117, script = '', qualitySelector = 'quality' }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width: +width, height: +height } });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(3500);
  if (script) {
    console.log('script ->', JSON.stringify(await page.evaluate(script)));
    await page.waitForTimeout(2500);
  }
  if (await driver.clearView(page)) {
    console.log('camera moved out of a solid it stood in');
    await page.waitForTimeout(1500);
  }
  await page.screenshot({ path: `${driver.OUT}/${name}.jpg`, type: 'jpeg', quality: 80 });
  const qualityText = await page.evaluate(
    ([d, qId]) => {
      const suggested = document.getElementById(qId)?.textContent?.trim().replace(/\s+/g, ' ') || '';
      return window[d].state.quality + ' (suggested ' + suggested + ')';
    },
    [driver.contract, qualitySelector],
  );
  console.log('saved', name, 'quality', qualityText);
  await driver.closeBrowser(browser);
}

/**
 * Runs a JS expression inside a settled world page and prints its JSON result.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.script Expression evaluated in the page.
 * @param {string} [options.address='']
 * @param {string} [options.quality='high']
 * @param {number} [options.dsf=2]
 * @param {number} [options.width=1728]
 * @param {number} [options.height=1117]
 */
async function evalInPage(driver, { script, address = '', quality = 'high', dsf = 2, width = 1728, height = 1117 }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: +dsf });
  await driver.applyStorage(ctx, { quality });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(4000);
  await page.evaluate(async d => {
    const app = window[d];
    app.holdQuality(true);
    app.env.flow = false;
    app.state.mode = 'inspect';
    for (let i = 0; i < 20; i++) {
      await app.bench(3);
      await new Promise(r => setTimeout(r, 80));
    }
  }, driver.contract);
  const result = await page.evaluate(script);
  console.log(JSON.stringify(result));
  await driver.closeBrowser(browser);
  return result;
}

/**
 * Captures several hand-placed camera views on one land, moving the player as needed to stream nearby detail.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.prefix Output filename prefix (`<OUT>/<prefix>-<v.n>.jpg`).
 * @param {string} options.address Route address of the land.
 * @param {number} [options.width=1728]
 * @param {number} [options.height=1117]
 * @param {Array<object>} options.views List of `{ n, p: [x,y,z], at: [x,y,z], t, g, atGround, go, wait }`: with `g` the height in `p` is over the
 *   ground there, with `atGround` the one in `at`.
 * @param {string} [options.hideSelector] Overlay selectors hidden before capture: the card and the keys, unless given.
 * @param {object} [options.storage] What the page remembers of an earlier visit (`applyStorage`): a quality, a setting.
 */
async function captureViews(
  driver,
  { prefix, address, width = 1728, height = 1117, views, storage, hideSelector = `${INFO_CARD_PARTS.card}, #keys, .card` },
) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: +width, height: +height } });
  await driver.applyStorage(ctx, { quality: 'high', muted: '1', ...storage });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(3000);
  console.log('loadTimes', JSON.stringify(await page.evaluate(d => window[d].loadTimes, driver.contract)));
  if (hideSelector) await page.addStyleTag({ content: `${hideSelector} { display: none !important; }` });
  let last = '';
  for (const v of views) {
    const go = v.go || [v.p[0], v.p[2]];
    if (go.join() !== last) {
      await page.evaluate(
        ([d, x, z]) => {
          const app = window[d];
          app.state.mode = 'play';
          app.placePlayer(x, z, 0);
        },
        [driver.contract, go[0], go[1]],
      );
      await page.waitForTimeout(v.wait || 5000);
      last = go.join();
    }
    const said = await page.evaluate(
      ([d, view]) => {
        const app = window[d];
        app.holdQuality(true);
        app.env.flow = false;
        app.env.time = view.t ?? 0.5;
        // Lock the sky at the view's hour too: a scene or a playing day cycle otherwise steers the hour away before the still.
        app.env.override = app.env.ovTarget = app.env.goal = app.env.time;
        Object.assign(app.env, view.env);
        app.state.mode = 'inspect';
        const y = view.g ? app.space.ground(view.p[0], view.p[2]) + view.p[1] : view.p[1];
        app.camera.position.set(view.p[0], y, view.p[2]);
        app.camera.lookAt(view.at[0], (view.atGround ? app.space.ground(view.at[0], view.at[2]) : 0) + view.at[1], view.at[2]);
        return { y: +y.toFixed(1), ground: +app.space.ground(view.p[0], view.p[2]).toFixed(1), q: app.state.quality };
      },
      [driver.contract, v],
    );
    await page.waitForTimeout(2500);
    if (await driver.clearView(page)) {
      console.log(v.n, 'camera moved out of a solid');
      await page.waitForTimeout(1200);
    }
    await page.screenshot({ path: `${driver.OUT}/${prefix}-${v.n}.jpg`, type: 'jpeg', quality: 78 });
    console.log('saved', prefix + '-' + v.n, JSON.stringify(said));
  }
  await driver.closeBrowser(browser);
}

/**
 * Runs a headless mobile layout check with optional script and touch taps, saving a still.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.name Output filename stem (`<OUT>/<name>.jpg`).
 * @param {string} [options.script='']
 * @param {string} [options.address='']
 * @param {boolean} [options.upright=false]
 * @param {Array<[number, number]>|string} [options.taps=[]]
 * @param {string} [options.panelSelector='.pf-panel:not([hidden])']
 */
async function emulatePhone(
  driver,
  { name, script = '', address = '', upright = false, taps = [], panelSelector = '.pf-panel:not([hidden])' },
) {
  const tapList = typeof taps === 'string' ? parseTaps(taps) : taps;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext(phoneContextOptions({ upright: !!upright }));
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(4000);
  if (script) {
    console.log('script ->', JSON.stringify(await page.evaluate(script)));
    await page.waitForTimeout(1200);
  }
  for (const [x, y] of tapList) {
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(900);
    console.log(
      'tapped',
      x,
      y,
      '-> open panel:',
      await page.evaluate(sel => (document.querySelector(sel) || {}).id || 'none', panelSelector),
    );
  }
  await page.screenshot({ path: `${driver.OUT}/${name}.jpg`, type: 'jpeg', quality: 80 });
  console.log('saved', name, await page.evaluate(d => document.body.className + ' | quality ' + window[d].state.quality, driver.contract));
  await browser.close();
}

// Lets streamed regions arrive and LODs settle at the current stand, then draws two clean frames.
async function settleStand(driver, page) {
  await page.evaluate(async d => {
    const app = window[d],
      wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    for (let i = 0; i < 30; i++) {
      await app.bench(3);
      await wait(75);
      if (i >= 10 && (!app.quarters || app.quarters.every(q => !q.job))) break;
    }
    app.state.measuring = true;
    app.draw();
    app.draw();
    app.state.measuring = false;
  }, driver.contract);
  if (await driver.clearView(page)) await settleStand(driver, page);
}

/**
 * Sweeps a land from multiple heights (four cardinal directions plus sunward at each height), saving each still
 * and a labelled contact sheet.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address='']
 * @param {number[]|string|function(object): Promise<number[]>} [options.at=''] Optional `[x, z]` or `'x,z'` stand
 *   coordinate, or a function given the loaded page that returns one: a stand only the page can choose (a point from the
 *   land's own ground) is found and swept in the same visit.
 * @param {string|number} [options.hour=''] Optional time-of-day override (`0..1`).
 * @param {string} [options.sheetName='sweep.jpg']
 * @param {Array<{ name: string, up: number, reach: number }>} [options.stands=SWEEP_STANDS]
 * @param {Array<[string, number, number]>} [options.quarters=SWEEP_QUARTERS]
 * @param {string} [options.defaultLabel='the title’s land']
 */
async function sweepLand(
  driver,
  {
    address = '',
    at = '',
    hour = '',
    sheetName = 'sweep.jpg',
    stands = SWEEP_STANDS,
    quarters = SWEEP_QUARTERS,
    defaultLabel = 'the title’s land',
  } = {},
) {
  const hourText = hour === '' || hour === undefined || hour === null ? '' : String(hour);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const context = await browser.newContext({ viewport: { width: 1728, height: 1117 }, deviceScaleFactor: 1 });
  await driver.applyStorage(context, { muted: '1', quality: 'high' });
  const page = await context.newPage(),
    said = [];
  page.on('pageerror', e => said.push('PAGE ERROR ' + e.message.slice(0, 300)));
  page.on(
    'console',
    m => (m.type() === 'error' || m.type() === 'warning') && said.push(m.type().toUpperCase() + ' ' + m.text().slice(0, 300)),
  );
  const canvasId = driver.canvasSelector.replace(/^#/, '');
  const prepareLand = async () => {
    await driver.enter(page, driver.routeUrl(address));
    await page.waitForTimeout(3500);
    await page.evaluate(
      ([d, cId, hr]) => {
        const app = window[d];
        for (const el of document.body.children) if (el.id !== cId) el.style.visibility = 'hidden';
        app.holdQuality(true);
        app.env.flow = false;
        if (hr !== '') app.env.time = +hr;
      },
      [driver.contract, canvasId, hourText],
    );
  };
  await prepareLand();
  const standAt = typeof at === 'function' ? await at(page) : at;
  const coords = Array.isArray(standAt) ? standAt : String(standAt).split(',').map(Number);

  const centre =
    coords.length === 2 && coords.every(Number.isFinite)
      ? { x: coords[0], z: coords[1] }
      : await page.evaluate(d => ({ x: window[d].camera.position.x, z: window[d].camera.position.z }), driver.contract);
  const captureStill = async stillName => {
    const buffer = await page.locator(driver.canvasSelector).screenshot({ type: 'jpeg', quality: 82 });
    fs.writeFileSync(`${driver.OUT}/sweep-${stillName}.jpg`, buffer);
    return buffer.toString('base64');
  };

  const stills = [];
  for (const stand of stands) {
    if (stills.length && driver.yieldTurn && (await driver.yieldTurn({ page })).yielded) {
      await prepareLand();
    }
    for (const [quarter, dx, dz] of quarters) {
      await page.evaluate(
        ({ d, x, z, up, reach, dx, dz }) => {
          const app = window[d],
            // a stand over water is on the water, as a visitor in a boat: on the bed under it the sweep saw the bed as a plane
            ground = (a, b) => Math.max(app.space.ground(a, b), app.space.waterLevel ?? -Infinity);
          app.state.mode = 'play';
          app.placePlayer(x, z, 0);
          app.state.mode = 'inspect';
          const eye = ground(x, z) + up,
            farX = x + dx * reach,
            farZ = z + dz * reach;
          app.camera.position.set(x, eye, z);
          app.camera.lookAt(farX, ground(farX, farZ) + Math.min(up * 0.1, 6), farZ);
        },
        { d: driver.contract, ...centre, up: stand.up, reach: stand.reach, dx, dz },
      );
      await settleStand(driver, page);
      stills.push({
        label: `${stand.name} ${quarter}  (${Math.round(centre.x)}, ${Math.round(centre.z)})`,
        image: await captureStill(`${stand.name}-${quarter}`),
      });
    }
    await page.evaluate(
      ({ d, x, z, up }) => {
        const app = window[d],
          ground = (a, b) => Math.max(app.space.ground(a, b), app.space.waterLevel ?? -Infinity),
          sun = app.env.sunDir;
        app.state.mode = 'play';
        app.placePlayer(x, z, 0);
        app.state.mode = 'inspect';
        const reach = 700,
          farX = x + sun.x * reach,
          farZ = z + sun.z * reach;
        app.camera.position.set(x, ground(x, z) + up, z);
        app.camera.lookAt(farX, ground(x, z) + up + Math.max(0.02, sun.y) * reach * 0.6, farZ);
      },
      { d: driver.contract, ...centre, up: stand.up },
    );
    await settleStand(driver, page);
    const hrLabel = await page.evaluate(d => window[d].env.time.toFixed(2), driver.contract);
    stills.push({
      label: `${stand.name} sunward  (hour ${hrLabel})`,
      image: await captureStill(`${stand.name}-sunward`),
    });
  }

  await writeContactSheet(browser, stills, `${driver.OUT}/${sheetName}`, {
    columns: quarters.length + 1,
    cellWidth: 760,
    cellHeight: 428,
    labelHeight: 26,
    pad: 8,
    quality: 0.86,
    background: '#16181c',
    font: '16px system-ui, sans-serif',
    labelBar: false,
  });
  console.log(
    `sweep: ${stills.length} stills of ${address || defaultLabel} over (${Math.round(centre.x)}, ${Math.round(centre.z)}), sheet: ${driver.OUT}/${sheetName}`,
  );
  for (const line of said) console.log(line);
  if (!said.length) console.log('nothing was said on the console');
  await driver.printLog(page);
  await browser.close();
}

/**
 * Captures a motion strip of a scripted scene at even time steps and writes a contact sheet.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} [options.address='']
 * @param {string} options.id Scene id or title substring.
 * @param {number} options.from Start second.
 * @param {number} options.to End second.
 * @param {number} options.step Seconds between frames.
 * @param {number} [options.columns=4]
 */
async function captureStrip(driver, { address = '', id, from, to, step, columns = 4 }) {
  const name = slugify(id);
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await driver.applyStorage(page, { quality: 'high' });
  const errs = new Set();
  page.on('pageerror', e => errs.add('PAGE ' + e.message.slice(0, 200)));
  page.on('console', m => m.type() === 'error' && errs.add('console ' + m.text().slice(0, 200)));
  await driver.enter(page, driver.routeUrl(address), { titledMs: 180000 });
  await page.waitForTimeout(2500);
  const found = await page.evaluate(
    ([d, target]) => {
      const app = window[d];
      const ev = app.findScene(target);
      if (ev) app.startScene(ev.id);
      return ev && ev.label + ' (' + ev.duration + ' s)';
    },
    [driver.contract, id],
  );
  if (!found) throw new Error('no scene called ' + id);
  const tiles = [];
  for (let t = +from; t <= +to + 1e-6; t += +step) {
    await page.waitForFunction(([d, s]) => window[d].director.ev && window[d].director.t >= s, [driver.contract, t], { timeout: 120000 });
    tiles.push({
      label: (+t).toFixed(2),
      image: (await page.locator(driver.canvasSelector).screenshot({ type: 'jpeg', quality: 80 })).toString('base64'),
    });
  }
  await writeContactSheet(browser, tiles, `${driver.OUT}/${name}-strip.jpg`, {
    columns: +columns,
    cellWidth: 480,
    cellHeight: 270,
    labelHeight: 0,
    pad: 0,
    quality: 0.78,
    background: '#000',
    labelPosition: 'overlay',
  });
  console.log(found, tiles.length, 'tiles', errs.size ? [...errs].join('\n') : 'no errors');
  await driver.closeBrowser(browser);
}

module.exports = {
  PHONE_USER_AGENT,
  SWEEP_QUARTERS,
  SWEEP_STANDS,
  captureStrip,
  captureViews,
  emulatePhone,
  evalInPage,
  parseOption,
  parseTaps,
  phoneContextOptions,
  sheetDimensions,
  slugify,
  sweepLand,
  takeShot,
  writeContactSheet,
};
