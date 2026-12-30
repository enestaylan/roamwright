import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { availableParallelism } from 'node:os';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import fewCores from '../tools/few-cores.cjs';
import { changedFiles, pagesToRun } from './browser-reach.mjs';
import { checkPageEdges } from './page-edges.mjs';
import { checkKeptQuality } from './kept-quality.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixtures = [
  'projected-surface',
  'water-surface',
  'cart-track',
  'shadow-passes',
  'shader-warmup',
  'shader-compile-matrix',
  'pre-show',
  'piece-batch',
  'cell-lod',
  'post-processing',
  'contact-shadows',
  'light-points',
  'outline-render',
  'strata-material',
  'terrain-rock',
  'atmosphere',
  'grid-cache-probe',
  'garment-material',
  'particle-audio',
  'rain-streaks',
  'material-lod',
  'waypoint-beacons-render',
  'crowd-skinning',
  'ship-meshes',
  'animal-kit',
  'figure-render',
  'cast-nameplates',
  'light-surface',
  'perf-box-render',
  'map-and-ui',
  'engine-pieces',
  'stone-and-thread',
  'laid-ground',
  'statues',
  'walk-in-building',
];
const examples = [
  'small-world.html',
  'camps-and-villages.html',
  'from-map.html',
  'scenes.html',
  'modern-town/index.html',
  'istanbul-1580/index.html',
  'small-place/index.html',
  'istanbul-today/index.html',
  'bilkent/index.html',
  'times-square/index.html',
];
// BROWSER_TEST_SINCE=<revision> runs only the pages the files changed since then can reach (test/browser-reach.mjs), and
// BROWSER_TEST_CHANGED names those files outright for a copy with no git; without either every page runs.
const landing = ['index.html', 'examples/index.html'];
const all = [...fixtures.map(name => 'test/' + name + '.html'), ...examples.map(name => 'examples/' + name), ...landing];
const picked = pagesToRun(root, all, changedFiles(root, process.env));
const chosen = new Set(picked.pages);
console.log('browser test: ' + picked.why);
if (!chosen.size) process.exit(0);
// Python reports the assigned port when stdout is unbuffered. Using port zero lets
// independent checkouts run browser tests at the same time.
// What a server around this run was told (SERVE_CERTIFICATE, SERVE_ENTRY and the like) is not for the fixtures: its paths hold in another folder.
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('SERVE_')));
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  const lines = createInterface({ input: site.stdout });
  const [startup] = await Promise.race([
    once(lines, 'line'),
    once(site, 'exit').then(([code]) => {
      throw new Error('Fixture server exited: ' + code);
    }),
  ]);
  const port = startup.match(/ port (\d+)/)?.[1];
  if (!port) throw new Error('Unexpected fixture server address: ' + startup);
  const base = 'http://localhost:' + port;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    // On a Mac the pages draw on its GPU through Metal, about ten times sooner than SwiftShader's software rendering, which
    // stays for Linux and for BROWSER_TEST_GL=swiftshader.
    args: [
      '--mute-audio',
      '--disable-audio-output',
      '--enable-webgl',
      ...(process.platform === 'darwin' && process.env.BROWSER_TEST_GL !== 'swiftshader'
        ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
        : ['--enable-unsafe-swiftshader']),
    ],
  });
  fewCores.withFewCores(browser);
  // Fixtures and example pages run on several pages at once, each with its own context and its own error lists, so one
  // page's message is never charged to another. BROWSER_TEST_WORKERS sets how many (1 runs them one after another).
  const workers = Math.max(1, Number(process.env.BROWSER_TEST_WORKERS) || Math.min(4, Math.max(1, availableParallelism() >> 1)));
  const openPage = async (options = { viewport: { width: 720, height: 405 } }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.setDefaultTimeout(120000); // pages share the processor with the others running beside them
    page.errors = [];
    page.warnings = [];
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('console', message => {
      const type = message.type();
      if (type === 'error') page.errors.push(message.text());
      else if (type === 'warning' && !message.text().includes('ReadPixels')) page.warnings.push(message.text());
    });
    // a script that never ran (a name its import does not find) leaves no result: the wait below ends at once and says why
    await page.addInitScript(() =>
      window.addEventListener('error', ({ message }) => message && (document.documentElement.dataset.broken ??= message)),
    );
    await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
    return page;
  };
  // Runs each item on the first free page, `workers` pages at once; the first failure fails the run.
  const onPages = async (items, run) => {
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(workers, items.length) }, async () => {
        const page = await openPage();
        try {
          while (next < items.length) {
            const item = items[next++];
            page.warnings.length = 0;
            await run(page, item);
          }
        } finally {
          await page.context().close();
        }
      }),
    );
  };
  await onPages(
    fixtures.filter(name => chosen.has('test/' + name + '.html')),
    async (page, fixture) => {
      await page.goto(base + '/test/' + fixture + '.html');
      await page.waitForFunction(() => {
        const result = document.getElementById('result');
        if (document.documentElement.dataset.broken) return true;
        return result && (result.dataset.result || /^(PASS|FAIL)/.test(result.textContent));
      });
      assert.deepEqual(page.errors, [], fixture + ' logged errors');
      const result = page.locator('#result');
      const report = await result.textContent();
      assert.ok((await result.getAttribute('data-result')) === 'pass' || report.startsWith('PASS'), report);
      assert.deepEqual(page.errors, [], fixture + ' logged errors');
      console.log(fixture, report);
    },
  );
  if (landing.some(page => chosen.has(page))) {
    const page = await openPage();
    const { errors, warnings } = page;
    // Landing page loads cleanly with all example preview images intact.
    warnings.length = 0;
    await page.goto(base + '/index.html', { waitUntil: 'networkidle' });
    const brokenImages = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img'))
        .filter(img => !img.complete || img.naturalWidth === 0)
        .map(img => img.getAttribute('src')),
    );
    assert.deepEqual(brokenImages, [], 'All landing page preview images should load');
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, [], 'Landing page should log no warnings');
    console.log('landing page OK');

    // Visiting /examples/ redirects to the root gallery while keeping query parameters.
    await page.goto(base + '/examples/index.html?view=all', { waitUntil: 'networkidle' });
    assert.ok(
      page.url().endsWith('/index.html?view=all'),
      'examples/index.html should redirect to root index.html keeping what follows the ?',
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, [], 'examples/index.html redirect should log no warnings');
    console.log('examples redirect OK');

    await page.context().close();
  }

  // Every example page loads without errors or warnings.
  await onPages(
    examples.filter(name => chosen.has('examples/' + name)),
    async (page, example) => {
      const { errors, warnings } = page;
      await page.goto(base + '/examples/' + example);
      await page.waitForFunction(
        () => document.documentElement.dataset.broken || document.querySelector('canvas:not([aria-hidden])')?.width === innerWidth,
      );
      const broken = await page.evaluate(() => document.documentElement.dataset.broken);
      assert.equal(broken, undefined, `${example} could not run: ${broken}`);
      // the canvas fills the page: a page shot skips Playwright's wait for a live canvas to hold still, which a busy Mac fails
      const opened = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
      if (example === 'scenes.html') {
        // Specific showcase views that must activate and draw cleanly without errors.
        for (const name of ['Fallen', 'Hands', 'Hair & necks', 'Flight drop']) {
          const view = page.getByRole('button', { name, exact: true });
          await view.click();
          assert.equal(await view.getAttribute('aria-pressed'), 'true', `${name} view activates`);
          await page.locator('canvas:not([aria-hidden])').screenshot({ timeout: 60000 });
        }
      }
      if (example === 'camps-and-villages.html') {
        let previous = opened;
        for (const name of [
          'Mountain village',
          'Ring camp',
          'Longhouse village',
          'Lane of shelters',
          "Travellers' camp",
          'Old quarry',
          'Valley overview',
        ]) {
          const button = page.getByRole('button', { name, exact: true });
          await button.click();
          assert.equal(await button.getAttribute('aria-pressed'), 'true', name + ' view activates');
          const current = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
          assert.ok(!current.equals(previous), name + ' changes the view');
          previous = current;
        }
      }
      assert.deepEqual(errors, [], `${example} logged errors`);
      assert.deepEqual(warnings, [], `${example} logged warnings`);
      console.log(example, 'rendered');
    },
  );
  if (chosen.has('examples/small-place/index.html')) {
    await checkKeptQuality(openPage, base + '/examples/small-place/index.html');
    console.log('quality: Automatic, and a choice that is kept, OK');
    await checkPageEdges(openPage, base + '/examples/small-place/index.html');
    console.log('the edges of the view, at a desk and on a phone, OK');
  }
} finally {
  await browser?.close();
  site.kill();
}
