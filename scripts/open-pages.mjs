// Opens every small world as it is published: staged as the public site is (`stage-pages.mjs`), served from a folder and opened in Chrome.
// The browser tests open the pages as they stand in the source, where nothing is bundled and nothing stands in for a module: what only
// the published pages do wrong shows here alone. A world passes that stands, with no error and nothing asked for that is not there.
//   node scripts/open-pages.mjs [world...] [--times=3]
// Then a visitor walks up to its nearest house, in and out again where it is one to walk into, and a hundred metres away and back (`house-walk.mjs`): what is told
// anew as one comes and goes must not need what the page let go of.
// Ground lies wherever a visitor may be set down, from the first picture on and after they went about (`bare-ground.mjs`): it fails where the land has holes.
// A world whose places have addresses of their own is opened at two of them as well, the one that came last and one at random: a place can be at fault
// where its world is not. The world whose workers do most is opened with one worker and with none besides: what comes first and what is waited for is another thing there.
// It says what a world holds once it stands, the megabytes of its script and arrays, and fails when more workers stay than a world at rest needs.
// `--times` opens them one after another, so many times each, and says what each world's time went to until its first picture stood: how fast a page
// is, is asked of a Mac with nothing else to do.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import fewCores from '../tools/few-cores.cjs';
import { bareGround } from './bare-ground.mjs';
import { WALKED_WITHIN, walkByHouse } from './house-walk.mjs';
import { stagePages } from './stage-pages.mjs';

const TYPES = {
    '.css': 'text/css',
    '.html': 'text/html',
    '.jpg': 'image/jpeg',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
  },
  ALL_CORES = 'times-square', // the one soonest there: with two workers none would be seen to stay too many
  STANDS_WITHIN = 300000, // milliseconds: a world that is at fault says so at once, a slow one only shares a busy Mac
  MOST_WORKED = 'bilkent', // the world whose workers do most
  AT_ONCE = 2, // are raised, each with a third of the computer's cores (tools/few-cores.cjs),
  WALKED_AT_ONCE = 3, // while so many that stand are walked through, which takes its time and few cores
  AFTER = 2000, // and as long again for what a world only asks for once it stands
  GOES_WITHIN = 10000, // milliseconds in which a title goes once all of the world stands
  RESTS_WITHIN = 90000, // milliseconds in which it has let go of what it was raised from, on a busy Mac too
  RESTS = 3, // looks in a row that must find nothing more let go
  BARE = 0.03, // of a land's area at most: the cellars under its houses, and corners behind the last of them
  WORKERS = 6; // that may stay once it stands

/** How Chrome begins what it says where the computer's sound device fails, in every page that has sound at once. */
const SOUND_DEVICE = 'The AudioContext encountered an error from the audio device';

/** So many places: asked for one, it gives what leaves it again, once one is free. */
function places(many) {
  const waiting = [];
  let free = many;
  return async () => {
    if (free) free--;
    else await new Promise(resolve => waiting.push(resolve));
    let isIn = true;
    return () => {
      if (!isIn) return;
      isIn = false;
      if (waiting.length) waiting.shift()();
      else free++;
    };
  };
}

/** Serves a folder as the public host does: a folder's address gives its page, and what is not there is a 404. */
function serve(folder) {
  const server = createServer((request, answer) => {
    let file = path.join(folder, decodeURIComponent(new URL(request.url, 'http://site').pathname));
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!file.startsWith(folder) || !existsSync(file)) return answer.writeHead(404).end();
    answer.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** What a page holds once it has let go of what it was raised from: megabytes of its script and arrays, and how many workers it keeps. */
async function heldBy(page) {
  const session = await page.context().newCDPSession(page),
    began = Date.now();
  await page.evaluate(() => Promise.resolve(window.world.land?.farther).then(() => {})); // the far country comes after the title, by all the workers
  let megabytes = Infinity,
    rests = 0; // looks in a row at which it let go of nothing
  for (;;) {
    await session.send('HeapProfiler.collectGarbage');
    const { usedSize, backingStorageSize = 0 } = await session.send('Runtime.getHeapUsage'),
      now = (usedSize + backingStorageSize) / 1e6;
    rests = megabytes - now < 1 ? rests + 1 : 0;
    megabytes = Math.min(now, megabytes);
    if (rests >= RESTS || Date.now() - began > RESTS_WITHIN) return { megabytes: Math.round(megabytes), workers: page.workers().length };
    await page.waitForTimeout(AFTER);
  }
}

/** The names of two of a world's places that have an address and a picture: the one that came last, and one at random. */
function placesToOpen(root, world) {
  const folder = path.join('examples', world, 'places');
  if (!existsSync(path.join(root, folder))) return [];
  const names = readdirSync(path.join(root, folder)).filter(file => file.endsWith('.webp')),
    told = execFileSync('git', ['-C', root, 'log', '-1', '--diff-filter=A', '--name-only', '--format=', '--', folder], {
      encoding: 'utf8',
    }),
    last = names.find(name => told.includes(`/${name}`));
  return [...new Set([last, names[Math.floor(Math.random() * names.length)]])].filter(Boolean).map(name => path.basename(name, '.webp'));
}

/** A new page and what is wrong in it as it goes on; `stopped` is kept once a script of it has stopped. */
async function watchedPage(browser) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }),
    faults = new Set();
  // a world whose script stopped will not stand any more: it is not waited for
  const stopped = new Promise(resolve =>
    page.on('pageerror', error => {
      faults.add(error.message);
      resolve();
    }),
  );
  // (what the page itself tells as an error: a change of an array that it has let go of, which would never be drawn)
  // (the computer's own sound device failing is no fault of a page)
  page.on('console', message => {
    const text = message.text().slice(0, 300);
    if (message.type() === 'error' && !text.startsWith(SOUND_DEVICE)) faults.add(text);
  });
  page.on('response', response => response.status() >= 400 && faults.add(`${response.status()} ${new URL(response.url()).pathname}`));
  return { page, faults, stopped };
}

/** Opens a world, at one of its places too, and says what was wrong: nothing when it stands, its title is gone and the visitor is there. `workers`: how many it has, as many as a look may unless given. */
async function openSoon(browser, address, workers = fewCores.fewOf() - 1) {
  const { page, faults, stopped } = await watchedPage(browser);
  await fewCores.tellCores(page, workers + 1);
  if (!workers) await page.addInitScript(() => delete globalThis.Worker);
  await page.goto(address, { waitUntil: 'commit', timeout: STANDS_WITHIN });
  const isThere = page
    .waitForFunction(() => window.world?.took?.settling !== undefined, null, { timeout: STANDS_WITHIN, polling: 200 })
    .catch(() => faults.add(`is not open after ${STANDS_WITHIN / 1000} s`));
  await Promise.race([isThere, stopped]);
  await page.waitForTimeout(AFTER);
  await page.close();
  return [...faults];
}

/**
 * Opens one world and says what was wrong with it, nothing when the list is empty, and what its time went to until it stood, in milliseconds.
 * `whileWalked` is given the walk to do: by then the world stands and its place at the raising is another's.
 */
async function openWorld(browser, address, hasAll, whileWalked) {
  const { page, faults, stopped } = await watchedPage(browser);
  if (!hasAll) await fewCores.tellCores(page, fewCores.fewOf());
  await page.goto(address, { waitUntil: 'commit', timeout: STANDS_WITHIN });
  const stands = page
    .waitForFunction(() => window.world?.camera, null, { timeout: STANDS_WITHIN })
    .catch(() => faults.add(`does not stand after ${STANDS_WITHIN / 1000} s`));
  await Promise.race([stands, stopped]);
  const took = await page.evaluate(() => ({ stands: Math.round(performance.now()), ...window.world?.took })).catch(() => null);
  const lookForGround = async when => {
    const { share, at } = await page.evaluate(bareGround).catch(error => ({ share: 0, at: void faults.add(error.message) }));
    if (share > BARE) faults.add(`no ground lies on ${(share * 100).toFixed(1)} % of its land ${when}, first at x ${at[0]}, z ${at[1]}`);
  };
  if (!faults.size) await lookForGround('as it opens');
  await page.waitForTimeout(AFTER);
  // the title goes once those near stand: one that stays on while everybody does waits for what was never told
  const goes = await page
    .waitForFunction(
      within => {
        if (window.world.took.settling !== undefined) return 'gone';
        const stands = document.querySelector('canvas[data-settled="true"]'); // (for a moment too before the next part has told of itself)
        window.standsSince = stands ? (window.standsSince ?? performance.now()) : undefined;
        return performance.now() - window.standsSince > within && 'stays';
      },
      GOES_WITHIN,
      { timeout: STANDS_WITHIN, polling: 200 },
    )
    .then(told => told.jsonValue())
    .catch(() => 'stays');
  if (goes === 'stays') faults.add(`its title stays though all of it stands (${GOES_WITHIN / 1000} s)`);
  const held = faults.size ? null : await heldBy(page);
  return whileWalked(async () => {
    const walked =
      held &&
      (await page.evaluate(walkByHouse, { pace: 12, rests: 2, within: WALKED_WITHIN }).catch(error => void faults.add(error.message)));
    if (walked) await lookForGround('after one went about in it');
    await page.close();
    return { faults: [...faults], took, held, walked };
  });
}

const root = path.resolve(import.meta.dirname, '..'),
  site = mkdtempSync(path.join(tmpdir(), 'open-pages-')),
  words = process.argv.slice(2),
  asked = words.filter(word => !word.startsWith('--')),
  times = Number(words.find(word => word.startsWith('--times='))?.split('=')[1] ?? 0),
  worlds = asked.length
    ? asked
    : readdirSync(path.join(root, 'examples')).filter(name => existsSync(path.join(root, 'examples', name, 'index.html')));
let browser, server;
try {
  await stagePages(root, site);
  server = await serve(site);
  browser = await chromium.launch({
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-audio-output'],
  });
  const open = async (world, whileWalked = walk => walk()) => {
    const { faults, took, held, walked } = await openWorld(
      browser,
      `http://127.0.0.1:${server.address().port}/examples/${world}/`,
      times || world === ALL_CORES,
      whileWalked,
    );
    if (held?.workers > WORKERS) faults.push(`keeps ${held.workers} workers once it stands, ${WORKERS} are enough`);
    if (faults.length) process.exitCode = 1;
    console.log(
      `open-pages: ${world}: ${faults.join(' | ') || `stands (${(took.stands / 1000).toFixed(1)} s), holds ${held.megabytes} MB, ${held.workers} workers; ${walked.wentIn ? 'in and out of' : 'by'} ${walked.house} (${walked.seconds} s)`}`,
    );
    if (times) console.log(JSON.stringify(took));
  };
  const openPlaces = async world => {
    for (const name of placesToOpen(root, world)) {
      const faults = await openSoon(browser, `http://127.0.0.1:${server.address().port}/examples/${world}/?r=location/${name}`);
      if (faults.length) process.exitCode = 1;
      console.log(`open-pages: ${world} at ${name}: ${faults.join(' | ') || 'opens'}`);
    }
  };
  const openWithFew = async world => {
    for (const [workers, said] of ['no worker', 'one worker'].entries()) {
      const faults = await openSoon(browser, `http://127.0.0.1:${server.address().port}/examples/${world}/`, workers);
      if (faults.length) process.exitCode = 1;
      console.log(`open-pages: ${world} with ${said}: ${faults.join(' | ') || 'opens'}`);
    }
  };
  if (times) for (let i = 0; i < times * worlds.length; i++) await open(worlds[i % worlds.length]);
  else {
    const raising = places(AT_ONCE),
      walking = places(WALKED_AT_ONCE);
    await Promise.all(
      worlds.map(async world => {
        const leave = await raising();
        try {
          await open(world, async walk => {
            const done = await walking();
            leave();
            return walk().finally(done);
          });
          const leaveAgain = await raising();
          await openPlaces(world)
            .then(() => world === MOST_WORKED && openWithFew(world))
            .finally(leaveAgain);
        } finally {
          leave();
        }
      }),
    );
  }
} finally {
  await browser?.close();
  server?.close();
  rmSync(site, { recursive: true, force: true });
}
