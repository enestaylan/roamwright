// Opens every small world as it is published: staged as the public site is (`stage-pages.mjs`), served from a folder and opened in Chrome.
// The browser tests open the pages as they stand in the source, where nothing is bundled and nothing stands in for a module: what only
// the published pages do wrong shows here alone. A world passes that stands, with no error and nothing asked for that is not there.
//   node scripts/open-pages.mjs [world...]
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
  STANDS_WITHIN = 100000, // milliseconds, on a busy Mac with every world opening at once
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

/** Opens one world and says what was wrong with it: nothing, when the list is empty. */
async function faultsOf(browser, address) {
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
  await page.goto(address);
  const stands = page
    .waitForFunction(() => window.world?.camera, null, { timeout: STANDS_WITHIN })
    .catch(() => faults.add(`does not stand after ${STANDS_WITHIN / 1000} s`));
  await Promise.race([stands, stopped]);
  await page.waitForTimeout(AFTER);
  await page.close();
  return [...faults];
}

const root = path.resolve(import.meta.dirname, '..'),
  site = mkdtempSync(path.join(tmpdir(), 'open-pages-')),
  asked = process.argv.slice(2),
  worlds = asked.length
    ? asked
    : readdirSync(path.join(root, 'examples')).filter(name => existsSync(path.join(root, 'examples', name, 'index.html')));
let browser, server;
try {
  await stagePages(root, site);
  server = await serve(site);
  browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
  await Promise.all(
    worlds.map(async world => {
      const since = Date.now(),
        faults = await faultsOf(browser, `http://127.0.0.1:${server.address().port}/examples/${world}/`);
      if (faults.length) process.exitCode = 1;
      console.log(`open-pages: ${world}: ${faults.join(' | ') || `stands (${Math.round((Date.now() - since - AFTER) / 1000)} s)`}`);
    }),
  );
} finally {
  await browser?.close();
  server?.close();
  rmSync(site, { recursive: true, force: true });
}
