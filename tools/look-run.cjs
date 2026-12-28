// Looks at films and places once each, in one browser: bursts of a film's frames; a place's random standing spots, a ten-second
// walk and a ten-second flight in it. While it plays them it steps the page by hand, a thirtieth of a second at a time, and
// judges every body in view by numbers (movement-check.cjs), so what it finds does not hang on how busy the Mac is.
//   const { runLooks, writeLookReport } = require('roamwright/tools/look-run.cjs');
// Several of these run side by side, each with its share (look-picker.cjs splitLooks); writeLookReport puts them on one sheet.
'use strict';
const fs = require('fs');
const path = require('path');
const { writeContactSheet } = require('./contact-sheet.cjs');
const { PLACE, isPlace } = require('./look-picker.cjs');
const { fadeLiftedInPage, readProblemsInPage, readyPageForSceneInPage, startSceneInPage, waitSceneReady } = require('./scene-run.cjs');
const { slugify } = require('./stills.cjs');
const { scoreLine } = require('./movement-score.cjs');

const STILLS_AT = [1.5, 5, 8.5]; // seconds of a walk or a flight that are kept
const ARRIVAL_MS = 1600, // a page just arrived finishes its place behind the picture: a film held within this stood still
  TITLE_MS = 2500, // a film's title card fades over this
  CAPTION_MS = 350;
const SCREEN = { width: 1280, height: 720 };

/** The files that run in the page, as one script that leaves their exports on `window.__look`. */
function pageScript(
  files = [
    'look-picker.cjs',
    'look-paths.cjs',
    'movement-check.cjs',
    'movement-stand.cjs',
    'movement-score.cjs',
    'beast-gaits.cjs',
    'beast-check.cjs',
    'movement-sample.cjs',
    'furniture-check.cjs',
    'lens-sample.cjs',
  ],
) {
  const wrap = file => `(module => { ${fs.readFileSync(path.join(__dirname, file), 'utf8')}\nreturn module.exports; })({ exports: {} })`;
  return `window.__look = Object.assign({}, ${files.map(wrap).join(',\n')});`;
}

/**
 * Holds the page's own loop and makes ready to step a film or a path by hand. Runs in the page.
 *
 * @param {{ debug: string, captionId?: string, path?: { fly: boolean, seed: number, spots: number[] }, views?: number[][], limits?: object, wood?: boolean }} arg
 *   `path` walks or flies the place the page stands in; without it the playing film is stepped. `views` are the spans of
 *   seconds in which a film shows nobody on purpose; `wood` judges nothing but which part of whom is in what furniture (furniture-check.cjs).
 * @returns {{ seconds: number, stopped: number } | null} How long the path is and for how much of it the walker was shut in;
 *   no seconds on open water, where nobody walks, and null where there is nowhere to stand.
 */
function beginLookInPage({ debug, captionId = '', path: way = null, views = [], limits, wood = false }) {
  const look = window.__look,
    app = window[debug],
    { camera } = app,
    box = document.getElementById(captionId);
  app.state.measuring = true;
  let caption = null,
    asked = 0;
  const readCaption = () => {
    if (asked++ % 5 === 0) {
      const r = box && box.classList.contains('on') && box.textContent.trim() && box.getBoundingClientRect();
      caption = r ? [r.left, r.top, r.right, r.bottom] : null;
    }
    return caption;
  };
  look.scorer = look.createMovementScore();
  look.judge = look.createMovementJudge(limits, [look.createStandJudge(limits), look.createBeastJudge(limits), look.scorer]);
  if (wood) look.judge = look.createWoodJudge(look.createWoodReader(app, look));
  look.sample = look.createMovementSampler(app, { caption: readCaption });
  look.shown = t => views.some(([from, to]) => t >= from - 0.1 && t < to);
  look.points = null;
  if (!way) return { seconds: Infinity, stopped: 0 };

  const { ground, drowned, blocked } = look.footing(app),
    from = (look.arrival ??= look.townOf(app, camera.position.clone()));
  // the arrival, or the first of the place's own spots a person can stand on
  const starts = [from, ...way.spots.map(look.standingSpot).map(s => ({ x: from.x + Math.sin(s.bearing) * s.away, z: from.z + Math.cos(s.bearing) * s.away }))]; // prettier-ignore
  const start = way.fly ? from : starts.find(s => !blocked(s.x, s.z));
  if (!start) return starts.every(s => drowned(s.x, s.z)) ? { seconds: 0, stopped: 0 } : null;
  const random = look.seededRandom(way.seed),
    place = { from: { x: start.x, z: start.z }, ground, waterLevel: app.space.waterLevel, blocked, yaw: random() * 2 * Math.PI, reach: way.fly ? 120 : 60 }; // prettier-ignore
  let stopped = 0;
  if (way.fly) look.points = look.flightPath(place, random);
  else ({ points: look.points, stopped } = look.walkPath(place, random));
  app.state.mode = 'inspect';
  return { seconds: look.points.at(-1).t, stopped };
}

/**
 * Steps the held page to `to` seconds of its film or path, judging every frame, and draws the last. Runs in the page.
 *
 * @param {{ debug: string, to: number, rate?: number }} arg
 * @returns {Promise<number>} The second it came to: less than `to` where the film ended first.
 */
async function stepLookInPage({ debug, to, rate = 30 }) {
  const look = window.__look,
    app = window[debug],
    dt = 1 / rate,
    film = !look.points,
    PATIENCE = 10000; // milliseconds a film may wait for something of the page's own (a space it goes to, being built)
  look.at = film ? app.director.t : (look.at ?? 0);
  let slice = performance.now(),
    moved = slice;
  while (look.at < to - dt / 2) {
    if (film && (!app.director.ev || app.director.ending)) break;
    if (!film) {
      const p = look.points[Math.min(look.points.length - 1, Math.round(look.at * rate))],
        level = Math.cos(p.pitch ?? -0.04);
      app.camera.position.set(p.x, p.y, p.z);
      app.camera.lookAt(p.x + Math.sin(p.yaw) * level, p.y + Math.sin(p.pitch ?? -0.04), p.z + Math.cos(p.yaw) * level);
    }
    app.step(dt);
    const before = look.at;
    look.at = film ? app.director.t : look.at + dt;
    if (film && look.at <= before) {
      if (performance.now() - moved > PATIENCE) break;
      await new Promise(resolve => setTimeout(resolve, 30));
      continue;
    }
    moved = performance.now();
    const frame = look.sample(look.at, dt);
    if (!film || look.shown(look.at)) frame.people ||= 1; // nobody need be in a place, nor in a view
    look.judge.frame(frame);
    if (performance.now() - slice > 40) {
      await new Promise(resolve => setTimeout(resolve, 0));
      slice = performance.now();
    }
  }
  app.draw();
  return look.at;
}

/** What the held look found, and the page's own loop let go again. Runs in the page. */
function endLookInPage({ debug }) {
  const look = window.__look;
  look.at = undefined;
  look.points = null;
  window[debug].state.measuring = false;
  return { faults: look.judge.faults(), score: look.scorer.score(), ...look.judge.seen() };
}

/** Puts the camera at a standing spot, or in a room somewhere a visitor can walk to, at its hour. Runs in the page. */
function standInPage({ debug, spot, setHour }) {
  const look = window.__look,
    app = window[debug],
    { camera, space, env } = app,
    from = (look.arrival ??= look.townOf(app, camera.position.clone())),
    dx = Math.sin(spot.bearing),
    dz = Math.cos(spot.bearing);
  app.holdQuality?.(true);
  if (setHour && env) {
    env.flow = false;
    env.time = env.override = env.ovTarget = env.goal = spot.hour;
  }
  app.state.mode = 'inspect';
  if (!space.flyable) {
    // somewhere a visitor can walk to from the arrival, turned to the farthest of the way there
    const { ground, blocked } = look.footing(app),
      { points } = look.walkPath({ from: { x: from.x, z: from.z }, ground, blocked, yaw: spot.bearing }, look.seededRandom(spot.bearing)),
      stand = points[Math.floor((points.length - 1) * spot.hour)],
      far = p => Math.hypot(p.x - stand.x, p.z - stand.z),
      to = points.reduce((a, b) => (far(b) > far(a) ? b : a)),
      on = far(to) > 0.5 ? to : { x: stand.x + dx, z: stand.z + dz };
    camera.position.set(stand.x, stand.y, stand.z);
    camera.lookAt(on.x, stand.y - 0.1 * Math.hypot(on.x - stand.x, on.z - stand.z), on.z);
    return;
  }
  const x = from.x + dx * spot.away,
    z = from.z + dz * spot.away;
  camera.position.set(x, Math.max(space.ground(x, z), space.waterLevel ?? -Infinity) + look.PATHS.eye, z);
  camera.lookAt(from.x, Math.max(space.ground(from.x, from.z), space.waterLevel ?? -Infinity) + 2, from.z);
}

/**
 * Looks at a share of films and places in one browser, and writes `<OUT>/look-<part>.json` and the stills it names.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {Array<{ name: string, route: string, numbers: number[], views?: number[][], night?: boolean }>} options.looks A film by its id with
 *   the seconds to keep (with none the whole film is judged and nothing kept), or a place by `location/<id>` with the numbers
 *   of its spots, the first of them seen at dusk or night with `night`; `route` is the address it opens by.
 * @param {string} [options.part='1'] Names this share's files.
 * @param {string} [options.captionId=''] The id of the caption's element.
 * @param {string} [options.hide=''] A selector of what stands over the picture and is no part of it (a frame counter, a card).
 * @param {string} [options.quality='high']
 * @param {object} [options.limits] Overrides of `MOVEMENT_LIMITS`.
 * @param {boolean} [options.wood=false] Whether to look only for bodies inside furniture.
 * @returns {Promise<Array<{ name: string, stills: Array<{ file: string, label: string }>, faults: object[], bodies: string[],
 *   seconds: number }>>} What was seen of each.
 */
async function runLooks(driver, { looks, part = '1', captionId = '', hide = '', quality = 'high', limits, wood = false }) {
  const debug = driver.contract,
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    context = await browser.newContext({ viewport: SCREEN }),
    seen = [];
  await driver.applyStorage(context, { quality, muted: '1' });
  if (wood) await context.addInitScript({ content: 'window.__roamwrightRetainPositions = true;' }); // the corners of the wood are read
  await context.addInitScript({ content: pageScript() });
  const page = await context.newPage();
  let errors = [],
    route = null;
  page.on('pageerror', e => errors.push('page error: ' + e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && errors.push('console: ' + m.text().slice(0, 300)));

  // The page's captions and titles come and go by the clock, which runs on while its loop is held.
  const settle = ms => page.waitForTimeout(ms);
  async function open(to) {
    route = null;
    await driver.enter(page, driver.routeUrl(to), { titledMs: 180000 });
    await page.waitForFunction(fadeLiftedInPage, undefined, { timeout: 30000 });
    await settle(ARRIVAL_MS);
    if (hide) await page.addStyleTag({ content: `${hide} { display: none !important; }` });
    route = to;
  }
  const evaluate = (run, arg = {}) => page.evaluate(run, { debug, ...arg });

  async function keep(entry, tag, label) {
    const file = `${slugify(entry.name.replace(PLACE, ''))}-${tag}.jpg`;
    await page.screenshot({ path: path.join(driver.OUT, file), type: 'jpeg', quality: 82 });
    entry.stills.push({ file, label: `${entry.name.replace(PLACE, '')} ${label}` });
  }
  async function finish(entry, where = '') {
    const { faults, bodies, score } = await evaluate(endLookInPage);
    entry.score = score ?? entry.score;
    entry.faults.push(...faults.map(fault => ({ ...fault, where })));
    entry.bodies.push(...bodies.filter(id => !entry.bodies.includes(id)));
  }

  async function film(entry, { numbers, views }) {
    await evaluate(readyPageForSceneInPage);
    if (!(await evaluate(startSceneInPage, { id: entry.name })) || !(await waitSceneReady(page, debug)))
      throw new Error('the film could not be prepared');
    await evaluate(beginLookInPage, { captionId, views, limits, wood });
    if (!numbers.length) await evaluate(stepLookInPage, { to: Infinity });
    for (const to of numbers) {
      const at = await evaluate(stepLookInPage, { to });
      if (at < to - 0.2) throw new Error(`the film stopped at ${at.toFixed(1)} s, before ${to} s`);
      await settle(entry.stills.length ? CAPTION_MS : TITLE_MS);
      await keep(entry, to.toFixed(1), `${to.toFixed(1)} s`);
    }
    await finish(entry);
    await page.evaluate(d => window[d].endScene(), debug);
    await page.waitForFunction(d => window[d].state.mode === 'play' && !window[d].director.ev, debug, { timeout: 60000 });
  }

  async function place(entry, { numbers, night }) {
    await evaluate(readyPageForSceneInPage);
    const { flyable, spots } = await page.evaluate(
      ([d, list]) => ({ flyable: Boolean(window[d].space.flyable), spots: list.map(window.__look.standingSpot) }),
      [debug, numbers],
    );
    for (const [i, spot] of spots.entries()) {
      if (night && i === 0) spot.hour = spot.night; // the first, so the walk and the flight have the last spot's daylight
      await evaluate(standInPage, { spot, setHour: flyable });
      await page.waitForTimeout(1200);
      if (flyable && (await driver.clearView(page))) await page.waitForTimeout(500); // in a room it would go through the wall
      await keep(entry, `spot-${i + 1}`, flyable ? `spot ${i + 1}, hour ${(spot.hour * 24).toFixed(0)}` : `spot ${i + 1}`);
    }
    for (const fly of flyable ? [false, true] : [false]) {
      const where = fly ? 'flight' : 'walk',
        way = await evaluate(beginLookInPage, { path: { fly, seed: numbers[0], spots: numbers }, limits, wood });
      if (!way) {
        entry.faults.push({ kind: 'SHUT', body: 'the walker', t: 0, measure: 'no spot of the place is open to stand on', where });
        continue;
      }
      if (!way.seconds) {
        await evaluate(endLookInPage);
        continue;
      }
      if (way.stopped > way.seconds / 2)
        entry.faults.push({ kind: 'SHUT', body: 'the walker', t: 0, measure: `has no way on for ${way.stopped.toFixed(0)} s`, where });
      for (const to of STILLS_AT) {
        await evaluate(stepLookInPage, { to });
        await keep(entry, `${where}-${to}`, `${where} ${to} s`);
      }
      await evaluate(stepLookInPage, { to: way.seconds });
      await finish(entry, where);
    }
    route = null; // the hour and the camera were moved: the next look opens the page anew
  }

  for (const look of looks) {
    const entry = { name: look.name, stills: [], faults: [], bodies: [], seconds: 0 },
      began = Date.now();
    errors = [];
    try {
      if (driver.yieldTurn && (await driver.yieldTurn({ page })).yielded) route = null;
      if (look.route !== route) await open(look.route);
      await (isPlace(look.name) ? place : film)(entry, look);
      const problems = await evaluate(readProblemsInPage, { kinds: ['error', 'warn'] });
      errors.push(...problems.map(problem => `${problem.kind}: ${problem.text}`));
    } catch (error) {
      errors.push(`could not be looked at: ${error.message.slice(0, 300)}`);
      entry.failed = true;
      route = null;
    }
    entry.faults.push(...[...new Set(errors)].map(text => ({ kind: 'PAGE', body: 'the page', t: 0, measure: text, where: '' })));
    entry.seconds = (Date.now() - began) / 1000;
    seen.push(entry);
    console.log(lookSummary(entry));
    fs.writeFileSync(path.join(driver.OUT, `look-${part}.json`), JSON.stringify(seen, null, 1)); // after each: a run that is stopped keeps what it saw
  }
  await driver.closeBrowser(browser);
  return seen;
}

/** What was seen of one thing, in lines: how many stills and bodies, how near life its people move (movement-score.cjs), then each fault with its body, its second and measure. */
function lookSummary({ name, stills, faults, bodies, seconds, score }) {
  const lines = faults.map(
    ({ kind, body, t, measure, where }) =>
      `  ${kind.padEnd(8)} ${[where, `${t.toFixed(1)} s`].filter(Boolean).join(' ')}  ${body}: ${measure}`,
  );
  return [
    `${name}: ${stills.length} stills, ${bodies.length} bodies, ${faults.length ? `${faults.length} faults` : 'no faults'} (${seconds.toFixed(0)} s)`,
    ...(score ? [`  ${scoreLine(score)}`] : []),
    ...lines,
  ].join('\n');
}

/**
 * Puts what the browsers saw on one sheet, and in one list of lines beside it.
 *
 * @param {object} browser A Playwright browser to draw the sheet in.
 * @param {Array<object>} seen Entries of `runLooks`, of every share.
 * @param {{ from: string, sheet: string, list: string, columns?: number }} files The stills' folder and the two files to write.
 * @returns {Promise<string>} The list.
 */
async function writeLookReport(browser, seen, { from, sheet, list, columns = 5 }) {
  const tiles = seen.flatMap(entry =>
    entry.stills.map(still => ({
      image: fs.readFileSync(path.join(from, still.file)).toString('base64'),
      label: still.label,
      warned: entry.faults.length > 0,
    })),
  );
  if (tiles.length) await writeContactSheet(browser, tiles, sheet, { columns, cellWidth: 480, cellHeight: 270, labelHeight: 24, pad: 6 });
  const text = seen.map(lookSummary).join('\n') + '\n';
  fs.writeFileSync(list, text);
  return text;
}

module.exports = { beginLookInPage, endLookInPage, lookSummary, pageScript, runLooks, standInPage, stepLookInPage, writeLookReport };
