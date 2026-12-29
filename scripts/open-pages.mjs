// Opens every small world as it is published: staged as the public site is (`stage-pages.mjs`), served from a folder and opened in Chrome.
// The browser tests open the pages as they stand in the source, where nothing is bundled and nothing stands in for a module: what only
// the published pages do wrong shows here alone. A world passes that stands, with no error and nothing asked for that is not there.
//   node scripts/open-pages.mjs [world...] [--times=3]
// `--times` opens them one after another, so many times each, and says what each world's time went to until its first picture stood: how fast a page
// is, is asked of a Mac with nothing else to do.
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { stagePages } from './stage-pages.mjs';

const TYPES = {
    '.css': 'text/css',
    '.html': 'text/html',
    '.jpg': 'image/jpeg',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
  },
  STANDS_WITHIN = 300000, // milliseconds: a world that is at fault says so at once, a slow one only shares a busy Mac
  AT_ONCE = 3, // each has workers for every core: more together only wait for each other
  AFTER = 2000; // and as long again for what a world only asks for once it stands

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

/** Opens one world and says what was wrong with it, nothing when the list is empty, and what its time went to until it stood, in milliseconds. */
async function openWorld(browser, address) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }),
    faults = new Set();
  // a world whose script stopped will not stand any more: it is not waited for
  const stopped = new Promise(resolve =>
    page.on('pageerror', error => {
      faults.add(error.message);
      resolve();
    }),
  );
  page.on('response', response => response.status() >= 400 && faults.add(`${response.status()} ${new URL(response.url()).pathname}`));
  await page.goto(address, { waitUntil: 'commit', timeout: STANDS_WITHIN });
  const stands = page
    .waitForFunction(() => window.world?.camera, null, { timeout: STANDS_WITHIN })
    .catch(() => faults.add(`does not stand after ${STANDS_WITHIN / 1000} s`));
  await Promise.race([stands, stopped]);
  const took = await page.evaluate(() => ({ stands: Math.round(performance.now()), ...window.world?.took })).catch(() => null);
  await page.waitForTimeout(AFTER);
  await page.close();
  return { faults: [...faults], took };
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
  browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
  const open = async world => {
    const { faults, took } = await openWorld(browser, `http://127.0.0.1:${server.address().port}/examples/${world}/`);
    if (faults.length) process.exitCode = 1;
    console.log(`open-pages: ${world}: ${faults.join(' | ') || `stands (${(took.stands / 1000).toFixed(1)} s)`}`);
    if (times) console.log(JSON.stringify(took));
  };
  if (times) for (let i = 0; i < times * worlds.length; i++) await open(worlds[i % worlds.length]);
  else {
    const waiting = worlds.values();
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (const world of waiting) await open(world);
      }),
    );
  }
} finally {
  await browser?.close();
  server?.close();
  rmSync(site, { recursive: true, force: true });
}
