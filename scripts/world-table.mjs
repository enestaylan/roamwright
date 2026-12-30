/**
 * Measures what each step of the quality of an example world gains and what the eye loses by it (`tools/quality-table.cjs`), from the places the
 * world itself offers, and writes the files `quality-<view>.<what>.json` and the stills beside them.
 *
 *   node scripts/world-table.mjs <world> [--out=table] [--phone] [--size=3840x2160] [--places=3] [--what=cost|loss] [--steps=a,b] [--rounds=2]
 *   node tools/quality-table.cjs table > table.md    # all of them as one table
 *
 * `--places` is how many of the world's own places are taken, the first ones, or the names of those wanted (`--places=street,quay`).
 * `--size` is a desk's screen: a smaller one tells the losses as well, with a quarter of the memory; what is gained is told at the full size.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const { runQualityTable } = createRequire(import.meta.url)('../tools/quality-table.cjs'),
  argv = process.argv.slice(2),
  flags = Object.fromEntries(argv.filter(word => word.startsWith('--')).map(word => word.slice(2).split('='))),
  [name] = argv.filter(word => !word.startsWith('--')),
  OUT = flags.out ?? 'table',
  LOAD = 120000, // milliseconds a world may take to stand
  SETTLE = 4000,
  isPhone = 'phone' in flags,
  [width, height] = (flags.size ?? '3840x2160').split('x').map(Number),
  SCREEN = isPhone
    ? { viewport: { width: 932, height: 430 }, screen: { width: 932, height: 430 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width, height }, deviceScaleFactor: 1 };
if (!name) throw new Error('world-table: name a world of examples/, as times-square');
mkdirSync(OUT, { recursive: true });
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  env: { ...process.env, SERVE_CERTIFICATE: '' },
  stdio: ['ignore', 'pipe', 'ignore'],
});
let browser;
try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line'),
    address = `http://localhost:${startup.match(/ port (\d+)/)[1]}/examples/${name}/index.html`;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--mute-audio', '--disable-audio-output', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const context = await browser.newContext(SCREEN);
  let page = null;
  async function open({ at }) {
    await page?.close();
    page = await context.newPage();
    await page.addInitScript(() =>
      addEventListener('webglcontextlost', ({ target }) => target.isConnected && console.error('the card gave the picture up'), true),
    );
    page.on('console', message => message.type() === 'error' && console.log('page:', message.text().slice(0, 300)));
    page.on('pageerror', error => console.log('page error:', error.message.slice(0, 300)));
    await page.goto(address);
    await page.waitForFunction(() => window.ROAMWRIGHT?.state.mode === 'play', null, { timeout: LOAD });
    await page.waitForFunction(() => document.querySelector('canvas').dataset.settled !== 'false', null, { timeout: LOAD }).catch(() => {});
    await page.evaluate(() => {
      const { env, holdQuality, uncapFrames } = window.ROAMWRIGHT;
      holdQuality(true);
      uncapFrames();
      if (env) env.flow = false;
    });
    if (at) await page.evaluate(view => window.ROAMWRIGHT.world.views.go(view), at);
    await page.waitForTimeout(SETTLE);
    return page;
  }
  const places = await (await open({ at: null })).evaluate(() => (window.ROAMWRIGHT.world.views?.views ?? []).map(one => one.name)),
    wanted = flags.places ?? '3',
    taken = /^\d+$/.test(wanted) ? places.slice(0, Number(wanted)) : places.filter(one => wanted.split(',').includes(one)),
    views = (taken.length ? taken : [null]).map(at => ({ name: `${name} ${at ?? 'start'}`, at }));
  await runQualityTable({ OUT, contract: 'ROAMWRIGHT' }, { views, open, argv, ...(!isPhone && { blocks: 2, seen: 2560 }) });
} finally {
  await browser?.close();
  site.kill();
}
