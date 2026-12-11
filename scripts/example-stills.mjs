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

const root = fileURLToPath(new URL('../', import.meta.url));
const docsDir = fileURLToPath(new URL('../docs/', import.meta.url));
mkdirSync(docsDir, { recursive: true });

/**
 * Ordered list of example pages and output JPEG filenames under docs/.
 */
export const STILLS = [
  { file: 'small-world.jpg', path: '/examples/small-world.html?seed=42' },
  { file: 'alpine-viaduct.jpg', path: '/examples/viaduct.html?seed=42' },
  { file: 'seeded-island.jpg', path: '/examples/island.html?seed=42' },
  { file: 'cleft-harbour.jpg', path: '/examples/cleft-harbour.html?seed=42' },
  { file: 'land.jpg', path: '/examples/land.html?seed=7' },
  { file: 'props-and-plants.jpg', path: '/examples/props-and-plants.html?seed=42&view=scaffold' },
  { file: 'towns.jpg', path: '/examples/towns.html?seed=7' },
  { file: 'camps-and-villages.jpg', path: '/examples/camps-and-villages.html?seed=42' },
  { file: 'town-fittings.jpg', path: '/examples/town-fittings.html?seed=42' },
  { file: 'fortification.jpg', path: '/examples/fortification.html?seed=11' },
  { file: 'house-kit.jpg', path: '/examples/house-kit.html?seed=42' },
  { file: 'rooms.jpg', path: '/examples/rooms.html?seed=42' },
  { file: 'crowds.jpg', path: '/examples/crowds.html?seed=17' },
  { file: 'animal-kit.jpg', path: '/examples/animals.html?seed=42' },
  { file: 'figure-motion.jpg', path: '/examples/figure-motion.html?seed=11' },
  { file: 'ships.jpg', path: '/examples/ships.html?seed=42' },
  { file: 'effects.jpg', path: '/examples/effects.html?seed=3' },
  { file: 'soundscape.jpg', path: '/examples/soundscape.html?seed=42' },
  { file: 'world-map.jpg', path: '/examples/world-map.html?seed=42' },
  { file: 'knowledge-graph.jpg', path: '/examples/knowledge-graph.html?seed=42' },
  { file: 'scenes.jpg', path: '/examples/scenes.html?seed=42' },
  { file: 'troops.jpg', path: '/examples/troops.html?seed=42' },
  { file: 'set-pieces.jpg', path: '/examples/set-pieces.html?seed=42&view=pit' },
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
    args: ['--mute-audio', '--enable-webgl', '--enable-unsafe-swiftshader'],
  });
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
    await page.waitForFunction(() => (document.querySelector('canvas')?.width ?? 0) >= 600, { timeout: 15000 });
    await page.waitForTimeout(500);
    const target = docsDir + item.file;
    let quality = 82;
    let buffer;
    for (;;) {
      buffer = await page.locator('canvas').first().screenshot({
        type: 'jpeg',
        quality,
        style: 'header, footer, aside { visibility: hidden !important; }',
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
