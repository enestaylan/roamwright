// Looks at the lands of a world as a visitor who comes by chance: stands drawn at random on every land, half at eye height and half low on
// the wing, by day, dusk, night and in rain, on one sheet; and a stand held still for a while, to see what moves.
//
//   const { runVisitor } = require('roamwright/tools/visitor.cjs');
//   await runVisitor(driver, { argv: ['--seed=7'], routes: { coast: 'location/harbour' } });
//
// The words of `argv`:
//   [--seed=1] [--lands=coast,hills] [--each=2] [--only=3,7] [--name=visitor]
//   --at='[{"land":"coast","x":0,"z":0,"up":1.7,"yaw":1.2,"pitch":-0.05,"hour":0.5,"rain":0}]'
//   ... --still=120 holds each stand that many seconds of the running world, a picture every tenth of it
// With a second build (`base2`) every stand is taken in that one first and then in this one, for pairs of before and after.
// A stand with an `address` and no x and z is where a visitor who opens that address arrives, looking as they do unless it has a
// yaw. The same seed gives the same stands, so a change is looked at from the same places before and after. Each stand's own
// line (what --at takes) is printed. The page's own object (`driver.debug`) gives `landSamples(land, turn)`, a promise of points of open country,
// road and coast and of the ordinary `town`, by turns; `placePlayer`, `holdQuality`, `env`, `space` and `camera` are its page contract's.
'use strict';
const { writeFileSync } = require('node:fs');
const path = require('node:path');
const { writeContactSheet } = require('./contact-sheet.cjs');
const { option } = require('./tool-words.cjs');

const KINDS = ['open', 'road', 'town', 'approach', 'coast'],
  // hour of the day (0.5 noon) and rain (0 to 1), by turns
  WEATHERS = [
    { hour: 0.42, rain: 0 },
    { hour: 0.745, rain: 0 },
    { hour: 0.93, rain: 0 },
    { hour: 0.58, rain: 1 },
  ],
  ENTRY_MS = 300000, // a land may take this long to open on a crowded machine
  EYE = 1.7,
  WING = 45, // metres over the ground
  PICTURES = 10; // of a stand that is held

/** The mulberry32 stream of numbers from 0 to 1. */
function randomFrom(start) {
  let state = start >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The stands of all lands, drawn at random: what kind of ground, how high, which way, which hour.
 *
 * @param {string[]} lands
 * @param {{ seed: number, each: number }} options `each`: how many to a land. The same seed gives the same stands.
 */
function drawStands(lands, { seed, each }) {
  const random = randomFrom(seed),
    stands = [];
  for (const land of lands)
    for (let i = 0; i < each; i++) {
      const n = stands.length;
      stands.push({
        land,
        kind: KINDS[(n + seed) % KINDS.length],
        turn: Math.floor(random() * 1000),
        up: n % 2 ? WING : EYE,
        yaw: +(random() * Math.PI * 2).toFixed(2),
        pitch: n % 2 ? -0.22 : -0.02,
        ...WEATHERS[(Math.floor(n / 2) + n) % WEATHERS.length],
      });
    }
  return stands;
}

/** The address of the land's ordinary town that a stand was drawn for. */
const findTown = (driver, page, { turn }) =>
  page.evaluate(
    ([debug, n]) => window[debug].landSamples(undefined, n).then(samples => samples.town && `location/${samples.town.address}`),
    [driver.debug, turn],
  );

/** The point a stand was drawn for, read from the ground of the land the page holds. */
const findPoint = (driver, page, { kind, turn }) =>
  page.evaluate(
    async ([debug, wanted, n]) => {
      const samples = await window[debug].landSamples(undefined, n),
        point = samples[wanted] ?? samples.road ?? samples.open ?? samples.coast;
      return point && { x: point.x, z: point.z };
    },
    [driver.debug, kind, turn],
  );

/** Where a stand is: as given, where a visitor who opens its address arrives, or the point it was drawn for. */
async function placeStand(driver, page, stand) {
  if (stand.x !== undefined) return true;
  if (stand.kind === 'town') stand.address ??= await findTown(driver, page, stand);
  if (stand.address) {
    await driver.enter(page, driver.routeUrl(stand.address));
    await page.waitForTimeout(2500);
    await hideControls(driver, page);
  }
  const point = stand.address
    ? await page.evaluate(debug => {
        const { x, z, yaw } = window[debug].player;
        return { x, z, yaw: yaw + Math.PI }; // the player's look is down its -z
      }, driver.debug)
    : await findPoint(driver, page, stand);
  if (!point) return false;
  stand.yaw ??= +point.yaw.toFixed(2);
  stand.x = +point.x.toFixed(1);
  stand.z = +point.z.toFixed(1);
  return true;
}

const hideControls = ({ canvasSelector }, page) =>
  page.addStyleTag({
    content: `body * { visibility: hidden !important; } ${canvasSelector} { visibility: visible !important; }`,
  });

async function takeStand(driver, page, stand, runs) {
  await page.evaluate(
    ([debug, { x, z }]) => {
      const world = window[debug];
      world.state.mode = 'play';
      world.placePlayer(x, z, 0);
    },
    [driver.debug, stand],
  );
  await page.waitForTimeout(5000);
  await page.evaluate(
    ([debug, place, runs]) => {
      const world = window[debug],
        { env, camera, space, state } = world;
      world.holdQuality(true);
      env.flow = runs;
      env.time = place.hour;
      env.override = env.ovTarget = env.goal = place.hour;
      env.sceneRain = place.rain;
      env.sceneRainComes = 0.5;
      env.rain = env.wet = place.rain;
      state.mode = 'inspect';
      camera.position.set(place.x, Math.max(space.ground(place.x, place.z), -1e3) + place.up, place.z);
      camera.lookAt(place.x + Math.sin(place.yaw) * 10, camera.position.y + Math.tan(place.pitch) * 10, place.z + Math.cos(place.yaw) * 10);
    },
    [driver.debug, stand, runs],
  );
  await page.waitForTimeout(3500);
  if (await driver.clearView(page)) await page.waitForTimeout(800);
}

/**
 * @param {object} driver The page driver.
 * @param {object} options
 * @param {string[]} [options.argv=[]] The words, above.
 * @param {Record<string, string>} options.routes The address each land is opened at, by its id.
 * @param {string} [options.base2] The other build's address.
 * @returns {Promise<number>} How many pictures were taken.
 */
async function runVisitor(driver, { argv = [], routes, base2 }) {
  const flag = (word, other = '') => option(argv, word) ?? other,
    held = +flag('still', '0'),
    name = flag('name', 'visitor'),
    // the builds looked at: this one alone, or the other's pictures beside each of its own
    builds = base2
      ? [
          { base: base2, mark: '-before' },
          { base: driver.BASE, mark: '-after' },
        ]
      : [{ base: driver.BASE, mark: '' }];
  const given = flag('at');
  let stands = given
    ? JSON.parse(given)
    : drawStands(flag('lands') ? flag('lands').split(',') : Object.keys(routes), { seed: +flag('seed', '1'), each: +flag('each', '2') });
  const only = flag('only').split(',').filter(Boolean).map(Number);
  stands = stands.map((stand, i) => ({ ...stand, no: stand.no ?? i })).filter(stand => !only.length || only.includes(stand.no));
  const browser = await driver.chromium.launch({
      executablePath: driver.shell,
      ...driver.GPU,
    }),
    context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    }),
    tiles = [];
  await driver.applyStorage(context, { quality: 'high', muted: '1' });
  let taken = 0;
  const picture = async (page, stand, i, mark) => {
    const second = held ? `, ${Math.round((held * i) / PICTURES)} s` : '',
      image = await page.screenshot({ type: 'jpeg', quality: 90 });
    writeFileSync(path.join(driver.OUT, `${name}-${String(stand.no).padStart(2, '0')}${held ? `-${i}` : ''}${mark}.jpg`), image);
    taken++;
    tiles.push({
      no: stand.no,
      image: image.toString('base64'),
      label: `${stand.no}${mark} ${stand.land} ${stand.address ?? stand.kind ?? ''} ${stand.up} m, hour ${stand.hour}${stand.rain ? ', rain' : ''}${second}`,
    });
  };
  const lookAt = async (land, { base, mark }) => {
    const page = await context.newPage();
    page.on('pageerror', error => console.log('PAGE ERROR', error.message.slice(0, 300)));
    try {
      await driver.enter(page, driver.routeUrl(routes[land], { base }), { titledMs: ENTRY_MS });
      await page.waitForTimeout(2500);
      await hideControls(driver, page);
      for (const stand of stands.filter(s => s.land === land)) {
        try {
          if (!(await placeStand(driver, page, stand))) throw new Error('no such point');
          await takeStand(driver, page, stand, held > 0);
          for (let i = 0; i < (held ? PICTURES : 1); i++) {
            if (i) await page.waitForTimeout((held * 1000) / PICTURES);
            await picture(page, stand, i, mark);
          }
          console.log(JSON.stringify(stand));
        } catch (error) {
          console.log('FAILED', JSON.stringify(stand), error.message.slice(0, 300));
        }
      }
    } catch (error) {
      console.log('FAILED', land, mark, error.message.slice(0, 300));
    }
    await page.close(); // also when it failed: a land left loading slows every one after it
  };
  for (const land of new Set(stands.map(stand => stand.land))) for (const build of builds) await lookAt(land, build);
  if (builds.length > 1) tiles.sort((a, b) => a.no - b.no);
  await writeContactSheet(browser, tiles, path.join(driver.OUT, `${name}-sheet.jpg`), {
    columns: builds.length > 1 ? 2 : 3,
    cellWidth: 640,
    cellHeight: 360,
  });
  await driver.closeBrowser(browser);
  return taken;
}

module.exports = { drawStands, runVisitor };
