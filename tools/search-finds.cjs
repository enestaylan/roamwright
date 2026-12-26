// Whether whoever the search of a world leads to stands there: goes to places of the search one after another and asks, on arrival, whether the one
// sought was found and can be seen. Writes search-finds.json and a still of what was missed.
//
//   const { runSearchFinds } = require('roamwright/tools/search-finds.cjs');
//   await runSearchFinds(driver, { argv: ['harbour', '--take=20'], routes: { coast: 'location/harbour' } });
//
// The page's own object (`driver.debug`) gives `worldSearchPanel()`, a promise of the search's `entries()`, `goTo(entry, spot)`, `lastArrival()`
// (`{ found, sought: [x, z] }`) and `landOf(space)`; a spot says who stands there, `target` (a sort) and `ref` (an id). The words of `argv`:
//   <space,space|all> [--each=<spots of a name, by place>] [--pages=<side by side>] [--scene] [--take=<at most>] [--seed=<n>] [--still=<every n-th>]
//   [--targets=actor,crowd,herd,body] [--who=<ref,ref>]
// `--scene`: those known only from a scene; without it those that live in the world.
'use strict';
const files = require('fs');
const path = require('path');
const { option, plain } = require('./tool-words.cjs');

const LEAST_SEEN = 60; // pixels of a 640 x 360 picture: a person twenty metres off, half of them behind a bush

// The page's own list of places to try, in the order of their spaces so that crossings are few.
function placesToTry({ debug, home, targets, spaces, each, scene, who, take, seed }) {
  const living = new Set(targets);
  let turn = seed;
  const random = () => (turn = (turn * 16807) % 2147483647) / 2147483647;
  return window[debug].worldSearchPanel().then(panel => {
    const list = [];
    panel.entries().forEach((entry, entryIndex) => {
      const seen = new Map();
      entry.spots
        .map((spot, spotIndex) => ({ spot, spotIndex, key: random() }))
        .sort((a, b) => a.key - b.key)
        .forEach(({ spot, spotIndex }) => {
          const place = `${spot.space}|${spot.place}`;
          if (spaces && !spaces.includes(spot.space)) return;
          if (who.length && !who.includes(spot.ref)) return;
          if (scene ? spot.target !== 'scene' : !living.has(spot.target)) return;
          if (seen.size >= each && !seen.has(place)) return;
          if (seen.has(place)) return;
          seen.set(place, spotIndex);
          list.push({
            e: entryIndex,
            s: spotIndex,
            land: panel.landOf(spot.space) ?? home,
            space: spot.space,
            name: entry.name,
            place: spot.place,
            target: spot.target,
            ref: spot.ref,
            key: random(),
          });
        });
    });
    return list
      .sort((a, b) => a.key - b.key)
      .slice(0, take)
      .sort((a, b) => a.space.localeCompare(b.space) || a.place.localeCompare(b.place));
  });
}

const arrived = debug => {
  const { state } = window[debug] ?? {};
  const load = document.getElementById('load'),
    fade = document.getElementById('fade');
  if (state?.mode !== 'play' || (load && !load.hidden) || (fade && parseFloat(getComputedStyle(fade).opacity) > 0.05)) return null;
  return window[debug].worldSearchPanel().then(panel => {
    const at = panel.lastArrival(),
      { player } = window[debug];
    if (!at) return null;
    const [x, z] = [at.sought[0] - player.x, at.sought[1] - player.z],
      turn = Math.atan2(-x, -z) - player.yaw;
    // how far off they stand, and how many degrees beside the middle of the view
    return {
      found: at.found,
      away: Math.round(Math.hypot(x, z)),
      aside: Math.round(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 57.3),
    };
  });
};

// How many pixels of the picture are the one sought: it is drawn with them and without, the world standing still between.
const pixelsOf = ([debug, ref]) => {
  const { actorList, player, draw, renderer } = window[debug],
    away = actor => Math.hypot(actor.x - player.x, actor.z - player.z),
    sought = actorList.filter(actor => (actor.primary ?? actor).id === ref && actor.active).sort((a, b) => away(a) - away(b))[0];
  if (!sought) return 0;
  if (sought.stilled) return undefined; // at rest, drawn with the others who are: not to be told apart
  const gl = renderer.getContext(),
    { drawingBufferWidth: width, drawingBufferHeight: height } = gl,
    picture = () => {
      for (let i = 0; i < 3; i++) draw();
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    },
    unlike = (p, q, i) => Math.abs(p[i] - q[i]) > 12,
    before = picture(),
    withThem = picture(),
    { visible } = sought.group;
  sought.group.visible = false;
  const without = picture();
  sought.group.visible = visible;
  let seen = 0; // a pixel that changes by itself, from one picture to the next, tells nothing
  for (let i = 1; i < before.length; i += 4) if (unlike(withThem, without, i) && !unlike(before, withThem, i)) seen++;
  return seen;
};

// From which side one comes upon them, in degrees: 0 before their face, 180 behind their back.
const sideOf = ([debug, ref]) => {
  const { actorList, player } = window[debug],
    away = actor => Math.hypot(actor.x - player.x, actor.z - player.z),
    sought = actorList.filter(actor => (actor.primary ?? actor).id === ref && actor.active).sort((a, b) => away(a) - away(b))[0];
  if (!sought) return undefined;
  const turn = Math.atan2(player.x - sought.x, player.z - sought.z) - sought.yaw;
  return Math.round(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 57.3);
};

// Whether the crowd whose member stands where the visitor was led is drawn: one shown with its scene's set is not where that is hidden.
const crowdDrawn = debug =>
  window[debug].worldSearchPanel().then(panel => {
    const { crowds, space } = window[debug],
      [x, z] = panel.lastArrival().sought,
      off = member => Math.hypot((member.ax ?? 1e9) - x, (member.az ?? 1e9) - z),
      nearest = crowds
        .filter(crowd => (crowd.space ?? space.id) === space.id && crowd.list?.length)
        .map(crowd => ({ crowd, away: Math.min(...crowd.list.map(off)) }))
        .sort((a, b) => a.away - b.away)[0];
    for (let holder = nearest?.crowd.shownWith; holder; holder = holder.parent) if (!holder.visible) return false;
    return true;
  });

// Who does stand round here, for whoever mends a miss: each crowd's kind, body and distance.
const crowdsNear = debug => {
  const { crowds, player, space } = window[debug];
  return crowds
    .filter(crowd => (crowd.space ?? space.id) === space.id && crowd.list?.length)
    .map(crowd => ({ crowd, away: Math.hypot(crowd.cx - player.x, crowd.cz - player.z) }))
    .sort((a, b) => a.away - b.away)
    .slice(0, 6)
    .map(({ crowd, away }) => `${crowd.kind}/${crowd.bodyPlate?.bodyDef.name ?? '-'} ${crowd.list.length} at ${Math.round(away)}`)
    .join(', ');
};

async function openPage(driver, browser) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await driver.applyStorage(page, { quality: 'low' });
  page.on('pageerror', error => console.log(`PAGE ERROR ${error.stack ?? error}`.slice(0, 600)));
  page.on('console', line => line.type() === 'error' && console.log(`CONSOLE ${line.text()}`.slice(0, 600)));
  return page;
}

const stands = debug => window[debug]?.state?.mode === 'play';

async function patiently(page, ask, debug, most) {
  const end = Date.now() + most;
  while (Date.now() < end) {
    // a crossing to another land is a new page
    const answer = await page.evaluate(ask, debug).catch(() => null);
    if (answer) return answer;
    await page.waitForTimeout(250);
  }
  return null;
}

// One page for each land, opened there: a crossing takes longer than all the places of a land.
async function look(driver, browser, { land, list, route, sides, every, farOff, actors }) {
  const page = await openPage(driver, browser),
    { debug } = driver,
    missed = [];
  try {
    await page.goto(driver.BASE + route, { waitUntil: 'domcontentloaded' });
    await patiently(page, stands, debug, 150000);
    await page.waitForTimeout(4000); // the page's own arrival is over
    for (const [i, one] of list.entries()) {
      await page.evaluate(
        ([debug, { e, s }]) =>
          window[debug].worldSearchPanel().then(panel => {
            const entry = panel.entries()[e];
            panel.goTo(entry, entry.spots[s]);
          }),
        [debug, one],
      );
      const at = await patiently(page, arrived, debug, 240000);
      if (at && actors.includes(one.target) && !farOff.includes(one.ref) && !one.ref?.startsWith('*')) {
        at.pixels = await page.evaluate(pixelsOf, [debug, one.ref]);
        at.side = await page.evaluate(sideOf, [debug, one.ref]);
        if (at.side !== undefined) sides.push(at.side);
      }
      if (at && !actors.includes(one.target)) at.drawn = await page.evaluate(crowdDrawn, debug);
      const well =
        at?.found && at.drawn !== false && at.away < (farOff.includes(one.target) ? 120 : 40) && at.aside < 35 && !(at.pixels < LEAST_SEEN);
      if (!well) {
        const near = await page.evaluate(crowdsNear, debug).catch(() => null);
        missed.push({ ...one, at, near });
        const said = await page
          .evaluate(() =>
            ['load', 'fade']
              .map(id => document.getElementById(id))
              .map(el => el && `${el.id} ${getComputedStyle(el).opacity} ${el.hidden} ${el.innerText}`)
              .join(' / '),
          )
          .catch(() => '');
        console.log(
          `MISSED ${one.name} | ${one.space} | ${one.place} | ${one.target} ${one.ref} | ${JSON.stringify(at)} | ${said.replace(/\s+/g, ' ')} | near: ${near}`,
        );
      }
      if (!well || i % every === 0) {
        await page.waitForTimeout(1500);
        const name = `finds-${land}-${String(i).padStart(3, '0')}-${well ? 'ok' : 'missed'}-${one.name.replace(/\W+/g, '_')}.jpg`;
        files.writeFileSync(path.join(driver.OUT, name), await page.screenshot({ type: 'jpeg', quality: 80 }));
      }
    }
  } catch (error) {
    missed.push({ land, error: error.message });
    console.log(`BROKE OFF ${land}: ${error.message.split('\n')[0]}`);
  }
  await page.close();
  return missed;
}

/**
 * How the arrivals went, in words.
 *
 * @param {number} tried
 * @param {object[]} missed
 * @param {number[]} sides From which side each of the people met was come upon, in degrees: 0 before their face.
 * @returns {string[]}
 */
function findsTold(tried, missed, sides) {
  const told = [`${tried} tried, ${missed.length} missed`];
  if (sides.length)
    told.push(
      `of ${sides.length} people met, ${sides.filter(side => side <= 70).length} from before, ${sides.filter(side => side > 110).length} from behind`,
    );
  return told;
}

/**
 * @param {object} driver The page driver.
 * @param {object} options
 * @param {string[]} [options.argv=[]] The words, above.
 * @param {Record<string, string>} options.routes The address each land is opened at, by its id; the first opens the page whose search is asked.
 * @param {string[]} [options.targets] The sorts of those who live in the world.
 * @param {string[]} [options.actors] The sorts that are a body of its own, whose pixels are counted.
 * @param {string[]} [options.farOff=[]] What is seen from far and is no body: its sort and its id.
 * @returns {Promise<boolean>} Whether none was missed.
 */
async function runSearchFinds(
  driver,
  { argv = [], routes, targets = ['actor', 'crowd', 'herd', 'body'], actors = ['actor', 'scene'], farOff = [] },
) {
  files.mkdirSync(driver.OUT, { recursive: true });
  const words = name => option(argv, name)?.split(',').filter(Boolean),
    [spaces = 'all'] = plain(argv),
    [home, first] = Object.entries(routes)[0],
    { debug } = driver,
    wanted = {
      debug,
      home,
      targets: words('targets') ?? targets,
      spaces: spaces === 'all' ? null : spaces.split(','),
      each: +(option(argv, 'each') ?? 1),
      scene: argv.includes('--scene'),
      who: words('who') ?? [],
      take: +(option(argv, 'take') ?? 1e6),
      seed: +(option(argv, 'seed') ?? 1),
    },
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    missed = [],
    sides = [];
  let tried = 0;
  try {
    const page = await openPage(driver, browser);
    await page.goto(driver.BASE + first, { waitUntil: 'domcontentloaded' });
    await patiently(page, stands, debug, 150000);
    const list = await page.evaluate(placesToTry, wanted);
    await page.close();
    tried = list.length;
    // a room is entered from the land it is in; the search's own list tells which
    const lands = [...Map.groupBy(list, one => one.land)];
    console.log(`search-finds: ${tried} places, ${lands.map(([land, some]) => `${land} ${some.length}`).join(', ')}`);
    await Promise.all(
      Array.from({ length: +(option(argv, 'pages') ?? 2) }, async () => {
        for (let next = lands.shift(); next; next = lands.shift()) {
          const [land, some] = next,
            every = +(option(argv, 'still') ?? 6);
          missed.push(...(await look(driver, browser, { land, list: some, route: routes[land], sides, every, farOff, actors })));
        }
      }),
    );
    files.writeFileSync(path.join(driver.OUT, 'search-finds.json'), JSON.stringify({ tried, missed }, null, 1));
    for (const line of findsTold(tried, missed, sides)) console.log(`search-finds: ${line}`);
  } finally {
    await driver.closeBrowser(browser);
  }
  return !missed.length;
}

module.exports = { findsTold, pixelsOf, placesToTry, runSearchFinds, sideOf };
