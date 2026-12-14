import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { availableParallelism } from 'node:os';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { changedFiles, pagesToRun } from './browser-reach.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixtures = [
  'projected-surface',
  'water-surface',
  'cart-track',
  'shadow-passes',
  'shader-warmup',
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
];
const examples = [
  'small-world.html',
  'towns.html',
  'camps-and-villages.html',
  'town-fittings.html',
  'fortification.html',
  'ships.html',
  'crowds.html',
  'animals.html',
  'figure-motion.html',
  'rooms.html',
  'house-kit.html',
  'props-and-plants.html',
  'effects.html',
  'soundscape.html',
  'land.html',
  'island.html',
  'cleft-harbour.html',
  'world-map.html',
  'knowledge-graph.html',
  'scenes.html',
  'troops.html',
  'set-pieces.html',
  'viaduct.html',
];
// BROWSER_TEST_SINCE=<revision> runs only the pages the files changed since then can reach (test/browser-reach.mjs), and
// BROWSER_TEST_CHANGED names those files outright for a copy with no git; without either every page runs.
const landing = ['index.html', 'examples/index.html', 'examples/land.html'];
const all = [...fixtures.map(name => 'test/' + name + '.html'), ...examples.map(name => 'examples/' + name), ...landing.slice(0, 2)];
const picked = pagesToRun(root, all, changedFiles(root, process.env));
const chosen = new Set(picked.pages);
console.log('browser test: ' + picked.why);
if (!chosen.size) process.exit(0);
// Python reports the assigned port when stdout is unbuffered. Using port zero lets
// independent checkouts run browser tests at the same time.
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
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
      '--enable-webgl',
      ...(process.platform === 'darwin' && process.env.BROWSER_TEST_GL !== 'swiftshader'
        ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']
        : ['--enable-unsafe-swiftshader']),
    ],
  });
  // Fixtures and example pages run on several pages at once, each with its own context and its own error lists, so one
  // page's message is never charged to another. BROWSER_TEST_WORKERS sets how many (1 runs them one after another).
  const workers = Math.max(1, Number(process.env.BROWSER_TEST_WORKERS) || Math.min(4, Math.max(1, availableParallelism() >> 1)));
  const openPage = async () => {
    const context = await browser.newContext({ viewport: { width: 720, height: 405 } });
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
        return result && (result.dataset.result || /^(PASS|FAIL)/.test(result.textContent));
      });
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
    await page.goto(base + '/examples/index.html?seed=42', { waitUntil: 'networkidle' });
    assert.ok(page.url().endsWith('/index.html?seed=42'), 'examples/index.html should redirect to root index.html keeping ?seed=');
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, [], 'examples/index.html redirect should log no warnings');
    console.log('examples redirect OK');

    // A page that is not shown (a tab opened in the background, a preview captured before it is displayed) draws no frames until
    // it is: the land is baked and on its canvas by then, not dark for want of a frame.
    const unshown = await browser.newContext({ viewport: { width: 720, height: 405 }, javaScriptEnabled: false });
    const bare = await unshown.newPage();
    await bare.goto(base + '/examples/land.html');
    const dark = await bare.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
    await unshown.close();
    const held = await browser.newContext({ viewport: { width: 720, height: 405 } });
    await held.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      let looked = false;
      window.framesSinceLooked = 0;
      const waiting = [];
      window.requestAnimationFrame = callback =>
        frame(time => {
          if (!looked) return waiting.push([callback, time]);
          window.framesSinceLooked++;
          callback(time);
        });
      window.lookAtPage = () => {
        looked = true;
        for (const [callback, time] of waiting.splice(0)) requestAnimationFrame(() => callback(time));
      };
    });
    const quiet = await held.newPage();
    const heldErrors = [];
    const heldWarnings = [];
    quiet.on('pageerror', error => heldErrors.push(error.message));
    quiet.on('console', message => {
      const type = message.type();
      if (type === 'error') heldErrors.push(message.text());
      else if (type === 'warning' && !message.text().includes('ReadPixels')) heldWarnings.push(message.text());
    });
    await quiet.goto(base + '/examples/land.html');
    // polled on an interval: the page's own frames are held back
    await quiet.waitForFunction(() => /^257 × 257 points/.test(document.querySelector('#status').textContent), null, { polling: 200 });
    assert.ok(
      await quiet.evaluate(() => document.querySelector('canvas').width === innerWidth),
      'the land is drawn before any frame comes',
    );
    const drawn = await quiet.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
    assert.ok(!drawn.equals(dark), 'the land is on its canvas before any frame comes');
    await quiet.evaluate(() => window.lookAtPage());
    await quiet.waitForFunction(() => window.framesSinceLooked > 0, null, { polling: 'raf', timeout: 30000 }); // the first frame after
    assert.deepEqual(heldErrors, [], 'land.html logs no error on a page that is not shown');
    assert.deepEqual(heldWarnings, [], 'land.html logs no warning on a page that is not shown');
    await held.close();
    console.log('land.html is drawn before its first frame');
    await page.context().close();
  }

  // Every example page loads without errors or warnings, and seed changes reach the shipped scene; the viaduct's page then
  // takes its interactive checks.
  await onPages(
    examples.filter(name => chosen.has('examples/' + name)),
    async (page, example) => {
      const { errors, warnings } = page;
      const captures = [];
      for (const seed of [42, 81]) {
        await page.goto(base + '/examples/' + example + '?seed=' + seed);
        await page.waitForFunction(() => document.querySelector('canvas')?.width === innerWidth);
        // the knowledge graph is laid out a slice a frame after its canvas is sized: its picture once the layout is done
        if (example === 'knowledge-graph.html') await page.waitForFunction(() => document.querySelector('.kg-status')?.hidden);
        // the canvas fills the page: a page shot skips Playwright's wait for a live canvas to hold still, which a busy Mac fails
        captures.push(await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 }));
        if (example === 'rooms.html') {
          const cellar = page.getByRole('button', { name: 'Rock cellar', exact: true });
          await cellar.click();
          assert.equal(await cellar.getAttribute('aria-pressed'), 'true');
          const shot = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
          assert.ok(!shot.equals(captures.at(-1)), 'the rock cellar replaces the small room');
        }
        if (example === 'props-and-plants.html') {
          const view = page.getByRole('button', { name: 'Scaffold', exact: true });
          await view.click();
          assert.equal(await view.getAttribute('aria-pressed'), 'true', 'Scaffold view activates');
          const upright = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
          await page.getByRole('button', { name: 'Tip scaffold', exact: true }).click();
          await page.getByRole('button', { name: 'Reset scaffold', exact: true }).waitFor();
          const fallen = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
          assert.ok(!fallen.equals(upright), 'Scaffold tip changes the rendered scene');
          await page.getByRole('button', { name: 'Reset scaffold', exact: true }).click();
          await page.getByRole('button', { name: 'Tip scaffold', exact: true }).waitFor();
        }
        if (
          example === 'animals.html' ||
          example === 'scenes.html' ||
          example === 'fortification.html' ||
          example === 'town-fittings.html'
        ) {
          // Specific showcase views that must activate and draw cleanly without errors.
          const viewNames = {
            'animals.html': ['Dragon', 'Serpent'],
            'scenes.html': ['Fallen', 'Flight drop'],
            'fortification.html': ['Weathered'],
            'town-fittings.html': ['Terraced stair', 'Strand'],
          }[example];
          for (const name of viewNames) {
            const view = page.getByRole('button', { name, exact: true });
            await view.click();
            assert.equal(await view.getAttribute('aria-pressed'), 'true', `${name} view activates`);
            await page.locator('canvas').screenshot({ timeout: 60000 });
          }
        }
        if (example === 'knowledge-graph.html') {
          // the most connected person chosen: its card names it and its neighbours; a misspelt search finds it again
          const hero = page.getByRole('button', { name: 'A person', exact: true });
          await hero.click();
          await page.locator('.kg-card h3').waitFor();
          assert.ok((await page.locator('.kg-card .kg-chips button').count()) > 1, 'the chosen person’s card lists its neighbours');
          await page.getByRole('button', { name: 'A search', exact: true }).click();
          await page.locator('.kg-results button').first().waitFor();
          assert.ok((await page.locator('.kg-results button').count()) >= 1, 'a misspelt name is still found');
          await page.getByRole('button', { name: 'Whole graph', exact: true }).click();
        }
        if (example === 'figure-motion.html' && seed === 42) {
          const studies = page.getByLabel('Movement study');
          const kinds = await studies.locator('option').evaluateAll(options => options.map(option => option.value));
          for (const kind of kinds) {
            await studies.selectOption(kind);
            await page.getByRole('button', { name: 'Play movement' }).click();
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            assert.deepEqual(errors, [], kind + ' runs in the motion example');
          }
        }
        if (example === 'towns.html') {
          let previous = captures.at(-1);
          for (const name of ['Canal quarter', 'Sinking wing']) {
            const button = page.getByRole('button', { name, exact: true });
            await button.click();
            assert.equal(await button.getAttribute('aria-pressed'), 'true', name + ' view activates');
            const current = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
            assert.ok(!current.equals(previous), name + ' changes the view');
            previous = current;
          }
        }
        if (example === 'ships.html') {
          let previous = captures.at(-1);
          const button = page.getByRole('button', { name: 'Longboat', exact: true });
          await button.click();
          assert.equal(await button.getAttribute('aria-pressed'), 'true', 'Longboat view activates');
          const current = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
          assert.ok(!current.equals(previous), 'Longboat changes the view');
        }
        if (example === 'camps-and-villages.html') {
          let previous = captures.at(-1);
          for (const name of ['Mountain village', 'Ring camp', 'Longhouse village', 'Valley overview']) {
            const button = page.getByRole('button', { name, exact: true });
            await button.click();
            assert.equal(await button.getAttribute('aria-pressed'), 'true', name + ' view activates');
            const current = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
            assert.ok(!current.equals(previous), name + ' changes the view');
            previous = current;
          }
        }
        if (example === 'set-pieces.html') {
          let previous = captures.at(-1);
          for (const name of [
            'Ice crevasse',
            'Freezing water',
            'Quarry pit',
            'Ore tubs & tips',
            'Ploughs',
            'Siege lines',
            'Aftermath',
            'Steppe camp',
          ]) {
            const button = page.getByRole('button', { name, exact: true });
            await button.click();
            assert.equal(await button.getAttribute('aria-pressed'), 'true', name + ' view activates');
            const current = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 60000 });
            assert.ok(!current.equals(previous), name + ' changes the view');
            previous = current;
          }
        }
        assert.deepEqual(errors, [], `${example} (seed=${seed}) logged errors`);
        assert.deepEqual(warnings, [], `${example} (seed=${seed}) logged warnings`);
      }
      assert.ok(!captures[0].equals(captures[1]), example + ' should render different seeds');
      console.log(example, 'rendered both seeds');
      if (example !== 'viaduct.html') return;
      // the viaduct's interactive checks drive the page it was just drawn on
      const capture = () => page.screenshot({ style: 'header, footer { visibility: hidden }', timeout: 60000 });
      const valley = await capture();
      await page.getByRole('button', { name: 'Trackside' }).click();
      const trackside = await capture();
      assert.ok(!trackside.equals(valley), 'Trackside should move the camera');
      await page.getByRole('button', { name: 'Run train' }).click();
      // Wait for a visible change rather than assuming a particular animation frame rate.
      let moving = await capture();
      for (let attempt = 0; attempt < 5 && moving.equals(trackside); attempt++) moving = await capture();
      assert.ok(!moving.equals(trackside), 'Train should move relative to the bridge');
      await page.getByRole('button', { name: 'Pause train' }).click();
      const paused = await capture();
      assert.ok((await capture()).equals(paused), 'Pausing should stop the train');
      assert.deepEqual(errors, []);
    },
  );
} finally {
  await browser?.close();
  site.kill();
}
