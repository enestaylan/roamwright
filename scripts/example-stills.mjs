/**
 * Capture a clean 1200x750 JPEG still of every example page's opening view into docs/*.jpg.
 * Run with `node scripts/example-stills.mjs [image.jpg ...]` (or `npm run stills` for all examples).
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import fewCores from '../tools/few-cores.cjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const docsDir = fileURLToPath(new URL('../docs/', import.meta.url));
mkdirSync(docsDir, { recursive: true });

/**
 * Ordered list of example pages and output JPEG filenames under docs/. A world is seen, once its title has gone, from `eye`
 * towards `aim`, without what stands over it; one that opens by itself, `drawn`, is waited for until its houses stand.
 */
export const STILLS = [
  { file: 'small-place.jpg', path: '/examples/small-place/index.html', eye: [-22, 1.9, 1], aim: [20, 1.6, 0] },
  { file: 'small-world.jpg', path: '/examples/small-world.html' },
  { file: 'from-map.jpg', path: '/examples/from-map.html' },
  { file: 'camps-and-villages.jpg', path: '/examples/camps-and-villages.html' },
  { file: 'scenes.jpg', path: '/examples/scenes.html' },
  { file: 'modern-town.jpg', path: '/examples/modern-town/index.html', drawn: true },
  { file: 'istanbul-1580.jpg', path: '/examples/istanbul-1580/index.html' },
  { file: 'istanbul-today.jpg', path: '/examples/istanbul-today/index.html', drawn: true },
  { file: 'bilkent.jpg', path: '/examples/bilkent/index.html', drawn: true },
  { file: 'times-square.jpg', path: '/examples/times-square/index.html', drawn: true },
];

const MAX_BYTES = 200 * 1024;
const requested = process.argv.slice(2);
const stills = requested.length ? STILLS.filter(item => requested.includes(item.file)) : STILLS;
for (const file of requested) if (!stills.some(item => item.file === file)) throw new Error('Unknown example image: ' + file);

const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  const lines = createInterface({ input: site.stdout });
  const [startup] = await Promise.race([
    once(lines, 'line'),
    once(site, 'exit').then(([code]) => {
      throw new Error('Server exited: ' + code);
    }),
  ]);
  const port = startup.match(/ port (\d+)/)?.[1];
  if (!port) throw new Error('Unexpected server address: ' + startup);
  const base = 'http://127.0.0.1:' + port;

  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    // on a Mac by its GPU, as test/browser.mjs does: a whole town takes software rendering longer than a page is waited for
    args: [
      '--mute-audio',
      '--disable-audio-output',
      '--enable-webgl',
      ...(process.platform === 'darwin'
        ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
        : ['--enable-unsafe-swiftshader']),
    ],
  });
  fewCores.withFewCores(browser);
  const page = await browser.newPage({ viewport: { width: 1200, height: 750 } });
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));

  for (const item of stills) {
    const errors = [];
    const onError = err => errors.push(err.message);
    const onConsole = msg => {
      const type = msg.type();
      if ((type === 'error' || type === 'warning') && !msg.text().includes('ReadPixels')) {
        errors.push(`${type}: ${msg.text()}`);
      }
    };
    page.on('pageerror', onError);
    page.on('console', onConsole);
    await page.goto(base + item.path, { waitUntil: 'networkidle', timeout: 30000 });
    if (item.eye) {
      await page.waitForFunction(() => window.world && !window.world.title.isOpen(), { timeout: 60000 });
      await page.evaluate(({ eye, aim }) => {
        const { visitor, camera } = window.world;
        visitor.end();
        camera.position.set(...eye);
        camera.lookAt(...aim);
        visitor.begin(false);
      }, item);
      await page.waitForTimeout(1500);
    }
    if (item.drawn) await page.waitForFunction(() => !!document.querySelector('canvas[data-settled="true"]'), null, { timeout: 60000 });
    await page.waitForFunction(
      () => Array.from(document.querySelectorAll('canvas:not([aria-hidden])')).some(({ width }) => width >= 600),
      null,
      { timeout: 15000 },
    );
    await page.evaluate(() => window.world?.people?.whole); // everybody near has come
    // the names over the roofs are for who goes about in the world, not for its picture
    await page.evaluate(() => {
      const { names } = window.world ?? {};
      if (!names) return;
      names.update = () => {};
      for (const { sp } of names.names.tags) sp.visible = false;
    });
    await page.waitForTimeout(500);
    const target = docsDir + item.file;
    let quality = 82;
    let buffer;
    for (;;) {
      buffer = await page.locator('canvas:not([aria-hidden])').first().screenshot({
        type: 'jpeg',
        quality,
        style: 'header, footer, aside, body:has(> .wd-canvas) > :not(canvas) { visibility: hidden !important; }',
      });
      if (buffer.length <= MAX_BYTES || quality <= 58) break;
      quality -= 6;
    }
    writeFileSync(target, buffer);
    page.off('pageerror', onError);
    page.off('console', onConsole);
    if (errors.length) throw new Error(`${item.path} logged errors: ${errors.join(' | ')}`);
    const kb = (statSync(target).size / 1024).toFixed(1);
    console.log(`${item.file.padEnd(22)} ${kb.padStart(6)} KB (q=${quality})`);
  }
} finally {
  await browser?.close();
  site.kill();
}
