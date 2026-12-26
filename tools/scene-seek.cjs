// The scene player's seek, checked in the page: for each scene, the states playing reaches (the world stepped on at the seek's
// fixed step from the scene's first second) are read at its middle, ten seconds either side, thirty on, and its last moment;
// then the player's own seeks (runtime/films/scene-seek.js), its keys and its bar are made to land on each of them, forward and
// back, and every landing is compared with the state played there: the cast's places, turns, poses and bones, the clock, the
// cue and the caption, the hour and the light, the camera, the effects in sight. Rapid seeks (several keys in one task, and a
// seek that lands within one slice followed at once by another) must land on the last asked for; no frame may show the world
// with the seek's curtain down while it is seeking or settling; the sound's muting is given back.
'use strict';
const files = require('fs');
const path = require('path');
const { phoneContextOptions } = require('./stills.cjs');
const { startSceneInPage } = require('./scene-run.cjs');

const STEP = 1 / 60; // runtime/films/scene-seek.js SEEK_STEP

// Plays the scene on from where it stands to `to` at the seek's fixed step, with no frame run between (state.measuring holds the
// loop), the very arithmetic the seeker's run uses, so the states reached are those a seek must land on.
function playToInPage({ debug, to, step }) {
  const game = window[debug],
    director = game.director;
  game.state.measuring = true;
  return new Promise(resolve => {
    const slice = () => {
      const began = performance.now();
      while (director.ev && !director.ending) {
        const left = to - director.t;
        if (left <= 1e-6) break;
        const next = (Math.round(director.t / step) + 1) / Math.round(1 / step);
        game.step(Math.min(next, to) - director.t, performance.now(), true);
        if (performance.now() - began > 40) return setTimeout(slice, 0);
      }
      game.scenePlayer.finishUnseenSteps();
      game.state.measuring = false;
      resolve(director.t);
    };
    slice();
  });
}

// What the scene stands at: numbers rounded to a millimetre or a thousandth, keyed by what they are.
function snapInPage({ debug }) {
  const game = window[debug],
    director = game.director,
    out = {},
    rounded = v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1000) / 1000 : v);
  out.t = rounded(director.t);
  out.clock = document.querySelector('#sc-player .spb-now').textContent;
  out.cue = director.si;
  out.cap = director.cap;
  const cap = document.getElementById('sc-caption');
  out.capText = cap?.classList.contains('on') ? cap.textContent.slice(0, 60) : '';
  for (const [k, v] of Object.entries(game.env)) if (typeof v === 'number' || typeof v === 'boolean') out['env.' + k] = rounded(+v);
  out['sun.i'] = rounded(game.sun?.intensity);
  const c = game.camera;
  out['cam.p'] = [c.position.x, c.position.y, c.position.z].map(rounded);
  out['cam.q'] = [c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w].map(rounded);
  out['cam.fov'] = rounded(c.fov);
  out['fx.shake'] = rounded(game.fx.shake);
  for (const [name, { obj }] of Object.entries(game.scenePlayer.props)) {
    if (obj.visible) out['prop.' + name] = [...obj.position.toArray(), ...obj.quaternion.toArray(), ...obj.scale.toArray()].map(rounded);
  }
  for (const id of Object.keys(director.ev.cast)) {
    const a = game.actors[id];
    const figure = a?.group;
    if (!figure) throw Error('Missing cast member ' + id);
    out['active.' + id] = a.active;
    if (!a.active && !figure.visible) continue;
    let bones = 0,
      i = 0;
    // A dismount takes the horse out of the group and remounting appends it. Compare the same bones in both trees.
    const nodes = [];
    figure.traverse(n => nodes.push(n));
    nodes
      .sort((a, b) => a.id - b.id)
      .forEach(n => {
        i++;
        bones += i * (n.position.x + n.position.y + n.position.z + n.quaternion.x + n.quaternion.y + n.quaternion.z) + (n.visible ? i : 0);
      });
    out['bones.' + id] = rounded(bones);
    const q = figure.quaternion,
      qs = q.w < 0 || (q.w === 0 && (q.x < 0 || (q.x === 0 && (q.y < 0 || (q.y === 0 && q.z < 0))))) ? -1 : 1;
    out['cast.' + id] = [figure.position.x, figure.position.y, figure.position.z, q.x * qs, q.y * qs, q.z * qs, q.w * qs, figure.scale.x]
      .map(rounded)
      .concat(a.pose ?? '', figure.visible);
  }
  // Only the script owns these. World mesh totals include streamed city blocks and change even while held.
  out.anchor = [director.A.x, director.A.y, director.A.z].map(rounded);
  out.fade = rounded(+getComputedStyle(document.getElementById('sc-fade')).opacity);
  out.card = !document.getElementById('sc-card').classList.contains('out');
  out.muted = !!game.audio.muted;
  return out;
}

// Keys whose values may differ between two equal states: they follow the page and not the scene.
const LOOSE = /^env\.(elapsed|frame|clock|real|wall|now)/;
/**
 * What differs between two states of a page, as `snapInPage` reads them.
 * @param {Record<string, any>} a
 * @param {Record<string, any>} b
 * @param {number} [tol=0.002] How far a number may be off; the bones' sum by that share of itself.
 * @returns {string[]} A line for each.
 */
function diff(a, b, tol = 0.002) {
  const rows = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (LOOSE.test(k)) continue;
    const x = a[k],
      y = b[k];
    const xs = Array.isArray(x) ? x : [x],
      ys = Array.isArray(y) ? y : [y];
    const bad =
      xs.length !== ys.length ||
      xs.some((v, i) =>
        typeof v === 'number' && typeof ys[i] === 'number'
          ? Math.abs(v - ys[i]) > (k.startsWith('bones.') ? tol * Math.max(1, Math.abs(v)) : tol)
          : v !== ys[i],
      );
    if (bad) rows.push(`${k}: ${JSON.stringify(x)} vs ${JSON.stringify(y)}`);
  }
  return rows;
}

// Watches every frame from now: one drawn with the curtain down while the player seeks or settles is a half-built state shown.
function watchCurtainInPage({ debug }) {
  const g = window[debug];
  window.__seekWatch = { frames: 0, bare: 0 };
  const tick = () => {
    if (!window.__seekWatch) return;
    const p = g.scenePlayer,
      on = document.getElementById('sc-seek')?.classList.contains('on');
    window.__seekWatch.frames++;
    if ((p.seeking() || p.settling()) && !on) window.__seekWatch.bare++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const settled = (page, d) =>
  page.waitForFunction(
    d => {
      const p = window[d].scenePlayer;
      return !p.seeking() && !p.settling() && !document.getElementById('sc-seek').classList.contains('on');
    },
    d,
    { timeout: 120000, polling: 16 },
  );
const frames = (page, n) =>
  page.evaluate(
    n =>
      new Promise(res =>
        (function f(k) {
          k ? requestAnimationFrame(() => f(k - 1)) : res();
        })(n),
      ),
    n,
  );

/**
 * @param {string[]} argv `<scene id>... [--phone] [--stills=<dir>] [--play=<s>]`: `--phone`, a turned phone page (touch; the bar is tapped)
 *   instead of a 3840 x 2160 desk (the bar is clicked and dragged); `--stills`, where the middle played and the middle reached by going
 *   back to it are kept; `--play`, seconds played after the checks, for the frames' cost (6).
 * @returns {{ ids: string[], phone: boolean, stills: string, play: number }}
 */
function parseSceneSeekArgs(argv) {
  const flag = (name, fallback = '') => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback,
    ids = argv.filter(a => !a.startsWith('--'));
  if (!ids.length) throw new Error('usage: scene-seek <scene id>... [--phone] [--stills=<dir>] [--play=<s>]');
  return { ids, phone: argv.includes('--phone'), stills: flag('stills'), play: Number(flag('play', '6')) };
}

/**
 * Checks each scene and prints a line to a check: `same`, or `DIFFERS` with what does.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv As `parseSceneSeekArgs` takes it.
 * @param {string} options.debug The page's own object, with the handles of its scene player: `scenePlayer` (`seek`, `paused`, `seeking`, `settling`,
 *   `finishUnseenSteps`, `props`), `director`, `state`, `step`, `env`, `sun`, `camera`, `fx`, `actors`, `audio` and `endScene`.
 * @param {(scene: object) => string} options.routeFor The route a scene's land is opened at, from its record in the page's catalog.
 * @returns {Promise<number>} How many checks differ.
 */
async function runSceneSeekCheck(driver, { argv, debug: GAME, routeFor }) {
  const { ids, phone, stills, play } = parseSceneSeekArgs(argv),
    kind = phone ? 'phone' : 'desk';
  if (stills) files.mkdirSync(stills, { recursive: true });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  let failed = 0;
  try {
    const context = await browser.newContext(
      phone ? phoneContextOptions({ upright: true }) : { viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 },
    );
    await driver.applyStorage(context, { quality: phone ? 'medium' : 'high', muted: '1' });
    const page = await context.newPage();
    page.on('pageerror', e => {
      failed++;
      console.log('PAGE ERROR', e.message.slice(0, 200));
    });
    page.on('console', m => m.type() === 'warning' && m.text().startsWith('scene seek') && console.log('WARN', m.text().slice(0, 200)));
    let route = '';
    await driver.enter(page, driver.routeUrl(''), { titledMs: 180000 });
    const catalog = await page.evaluate(d => Object.fromEntries(window[d].scenes.map(e => [e.id, e])), driver.contract);
    for (const id of ids) {
      if (!catalog[id]) throw new Error('Unknown scene ' + id);
      const want = routeFor(catalog[id]);
      if (want !== route) {
        await driver.enter(page, driver.routeUrl((route = want)), { titledMs: 180000 });
        await page.waitForTimeout(2000);
      }
      // The director's probe pause holds the cue clock at zero until the first fixed step.
      await page.evaluate(d => {
        window[d].director.paused = true;
      }, GAME);
      if (!(await page.evaluate(startSceneInPage, { debug: driver.contract, id })))
        throw new Error(`${id}: the director did not take the scene`);
      await page.waitForFunction(
        d =>
          window[d].director.ev &&
          window[d].director.ready &&
          window[d].state.arrivalFrame === -1 &&
          !document.getElementById('sc-player').hidden,
        GAME,
        { timeout: 180000 },
      );
      const dur = await page.evaluate(d => window[d].director.ev.dur, GAME);
      const at = s => Math.round(s / STEP) * STEP;
      const middle = at(dur / 2),
        END = dur - STEP,
        points = { back10: middle - 10, mid: middle, on10: middle + 10, on30: Math.min(middle + 30, END), end: END };
      const log = (...a) => console.log(`${id} ${kind}:`, ...a);
      const mutedBefore = await page.evaluate(d => {
        window[d].audio.mute(!document.body.classList.contains('phone'));
        return !!window[d].audio.muted;
      }, GAME);
      await page.keyboard.press('Space');
      await page.evaluate(d => {
        if (!window[d].scenePlayer.paused()) throw Error('Space did not pause');
        window[d].director.paused = false;
      }, GAME);
      // the states playing reaches, from the scene's first second
      await page.evaluate(playToInPage, { debug: GAME, to: STEP, step: STEP });
      await settled(page, GAME);
      await frames(page, 4);
      await page.waitForTimeout(350);
      const ref = { start: await page.evaluate(snapInPage, { debug: GAME }) };
      for (const [name, t] of Object.entries(points).sort((a, b) => a[1] - b[1])) {
        await page.evaluate(playToInPage, { debug: GAME, to: t, step: STEP });
        await settled(page, GAME);
        await frames(page, 6);
        await page.waitForTimeout(350); // a caption shows a beat after its time (runtime/films/scene-director.js)
        ref[name] = await page.evaluate(snapInPage, { debug: GAME });
        if (name === 'mid' && stills) await page.screenshot({ path: path.join(stills, `${id}-${kind}-played.png`) });
      }
      await page.evaluate(watchCurtainInPage, { debug: GAME });
      const check = async (what, name, act) => {
        const began = Date.now();
        await act();
        await settled(page, GAME);
        const ms = Date.now() - began;
        await frames(page, 6);
        await page.waitForTimeout(350); // a caption shows a beat after its time (runtime/films/scene-director.js)
        const got = await page.evaluate(snapInPage, { debug: GAME });
        const rows = diff(ref[name], got);
        if (rows.length) failed++;
        log(
          `${rows.length ? 'DIFFERS' : 'same'}  ${what} -> ${name} (t ${got.t}, ${ms} ms)${rows.length ? '\n    ' + rows.slice(0, 12).join('\n    ') : ''}`,
        );
        return got;
      };
      const seek = t => () => page.evaluate(([d, t]) => window[d].scenePlayer.seek(t), [GAME, t]);
      const keys = (key, n) => () =>
        page.evaluate(
          ([key, n]) => {
            for (let i = 0; i < n; i++) document.dispatchEvent(new KeyboardEvent('keydown', { code: key, key, bubbles: true }));
          },
          [key, n],
        );
      await check('back from the end', 'mid', seek(middle));
      if (stills) await page.screenshot({ path: path.join(stills, `${id}-${kind}-seeked.png`) });
      await check('to the end', 'end', seek(dur + 5));
      await check('back to the start', 'start', seek(0));
      await check('forward from the start', 'mid', seek(middle));
      await check('ArrowRight', 'on10', async () => page.keyboard.press('ArrowRight'));
      await check('ArrowLeft', 'mid', async () => page.keyboard.press('ArrowLeft'));
      await check('ArrowLeft', 'back10', async () => page.keyboard.press('ArrowLeft'));
      await check('ArrowRight x4 at once', 'on30', keys('ArrowRight', 4));
      await check('a seek within one slice, then another at once', 'on10', () =>
        page.evaluate(
          ([d, a, b]) => (window[d].scenePlayer.seek(a), window[d].scenePlayer.seek(b)),
          [GAME, middle + 30 + STEP, middle + 10],
        ),
      );
      await check('a seek back, then one on at once', 'on30', () =>
        page.evaluate(([d, a, b]) => (window[d].scenePlayer.seek(a), window[d].scenePlayer.seek(b)), [GAME, 1, middle + 30]),
      );
      // the bar itself: a tap (phone) or a drag (desk) on the scrubber lands where it was let go
      const box = await page.evaluate(() => {
        const r = document.querySelector('#sc-player .spb-track').getBoundingClientRect();
        return { x: r.left, y: r.top + r.height / 2, w: r.width, h: r.height, turned: document.body.classList.contains('turned') };
      });
      if (phone && box.turned) await page.touchscreen.tap(box.x + box.w / 2, box.y - box.h / 4);
      else if (phone) await page.touchscreen.tap(box.x + box.w * 0.25, box.y);
      else {
        await page.mouse.move(box.x + box.w * 0.6, box.y);
        await page.mouse.down();
        await page.mouse.move(box.x + box.w * 0.7, box.y, { steps: 4 });
        await page.mouse.move(box.x + box.w * 0.25, box.y, { steps: 4 });
        await page.mouse.up();
      }
      await settled(page, GAME);
      const landed = await page.evaluate(d => window[d].director.t, GAME);
      const barOk = Math.abs(landed - dur * 0.25) < Math.max(1, dur * 0.02);
      if (!barOk) failed++;
      log(`${barOk ? 'same' : 'DIFFERS'}  ${phone ? 'tap' : 'drag'} on the scrubber at a quarter: t ${landed.toFixed(2)} of ${dur}`);
      const still = await page.evaluate(d => window[d].scenePlayer.paused(), GAME);
      const mutedAfter = await page.evaluate(d => !!window[d].audio.muted, GAME);
      const watch = await page.evaluate(() => window.__seekWatch);
      const fine = still && mutedAfter === mutedBefore && watch.bare === 0;
      if (!fine) failed++;
      log(
        `${fine ? 'same' : 'DIFFERS'}  still paused ${still}; muted ${mutedBefore} before, ${mutedAfter} after; frames with the world bare while seeking ${watch.bare} of ${watch.frames}`,
      );
      // playing on, for the frames' cost with the bar shown
      await page.locator('#sc-player .spb-play').click();
      await page.waitForFunction(d => !window[d].scenePlayer.paused(), GAME);
      await page.mouse.move(box.x + box.w * 0.5, box.y - 80);
      const gaps = await page.evaluate(
        ([d, s]) =>
          new Promise(res => {
            const g = [];
            let last = performance.now();
            const end = last + s * 1000;
            (function f(now) {
              g.push(now - last);
              last = now;
              if (now < end) requestAnimationFrame(f);
              else res({ g, t: window[d].director.t });
            })(last);
          }),
        [GAME, play],
      );
      const sorted = gaps.g.slice(1).sort((a, b) => a - b);
      const q = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]?.toFixed(1);
      log(
        `played ${play} s on to t ${gaps.t.toFixed(1)}: ${sorted.length} frames, median ${q(0.5)} ms, p95 ${q(0.95)} ms, worst ${q(1)} ms`,
      );
      await page.evaluate(d => {
        delete window.__seekWatch;
        window[d].endScene();
      }, GAME);
      await page.waitForFunction(d => !window[d].director.ev, GAME, { timeout: 60000 });
    }
  } finally {
    await driver.closeBrowser(browser, 8000);
  }
  console.log(failed ? `scene-seek: ${failed} check(s) differ` : 'scene-seek: every seek landed on the state played there');
  return failed;
}

module.exports = { diff, parseSceneSeekArgs, runSceneSeekCheck };
