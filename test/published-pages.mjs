// The examples as they are published (scripts/stage-pages.mjs), in a browser: every page at a desk's and a phone's size, one after the
// other, and what a visitor sees whose browser kept a page from before a publish, or whose page has lost its files.
//   [PORT=9050] npm run test:pages
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import fewCores from '../tools/few-cores.cjs';
import { loadingBarHtml } from '../runtime/loading/loading-page.js';
import { describeSite } from '../scripts/public-pages.mjs';
import { stagePages } from '../scripts/stage-pages.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const work = mkdtempSync(path.join(tmpdir(), 'published-pages-')),
  first = path.join(work, 'first'),
  second = path.join(work, 'second');
const { folder } = await stagePages(path.resolve(import.meta.dirname, '..'), first);
describeSite(first, { address: JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).homepage, isWhole: false });

// Another version of the site: the same pages, with their files in a folder of another name.
const secondFolder = 'made-000000000000',
  pages = readdirSync(path.join(first, 'examples'), { recursive: true }).filter(name => name.endsWith('.html') && name !== 'index.html');
cpSync(first, second, { recursive: true });
renameSync(path.join(second, folder), path.join(second, secondFolder));
for (const name of pages) {
  const file = path.join(second, 'examples', name);
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll(folder, secondFolder));
}

// Serves one folder as GitHub Pages does: gzipped, each file good for ten minutes. `keepScripts` false has the browser keep pages alone.
const serving = { site: first, keepScripts: true, asked: [] };
const server = createServer((request, answer) => {
  const name = decodeURIComponent(new URL(request.url, 'http://site').pathname),
    asked = path.join(serving.site, name.endsWith('/') ? `${name}index.html` : name),
    type = TYPES[path.extname(asked)];
  serving.asked.push(name);
  if (name === '/favicon.ico') return answer.writeHead(204).end();
  if (!asked.startsWith(serving.site) || !existsSync(asked) || !statSync(asked).isFile()) return answer.writeHead(404).end();
  answer.writeHead(200, {
    'content-type': type ?? 'text/plain',
    'content-encoding': 'gzip',
    'cache-control': serving.keepScripts || type === TYPES['.html'] ? 'max-age=600' : 'no-store',
  });
  answer.end(gzipSync(readFileSync(asked)));
});
await new Promise(resolve => server.listen(Number(process.env.PORT) || 0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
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
  const openPage = async context => {
    const page = await context.newPage();
    page.setDefaultTimeout(180000);
    page.said = [];
    page.on('pageerror', error => page.said.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type()) && !message.text().includes('ReadPixels')) page.said.push(message.text());
    });
    return page;
  };
  const notice = page => page.locator('.opening');
  const drawn = async page => {
    await page.locator('canvas[data-drawn], .opening.failed').first().waitFor();
    assert.ok(await page.locator('canvas[data-drawn]').count(), `${page.url()} draws its first picture: ${page.said.join('; ')}`);
  };

  const sizes = {
    desk: { viewport: { width: 1280, height: 800 } },
    phone: { viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true },
  };
  for (const [size, options] of Object.entries(sizes)) {
    const context = await browser.newContext(options);
    for (const name of ['index.html', ...pages.map(page => `examples/${page}`)]) {
      const page = await openPage(context);
      await page.goto(`${base}/${name}`);
      if (name !== 'index.html') {
        await drawn(page);
        await page.locator('.tt-page').waitFor({ state: 'detached' }); // a title goes by itself over the finished picture
        assert.equal(await notice(page).isVisible(), false, `${name}: the notice goes with the first picture`);
        const picture = await page.screenshot({ style: 'header, footer, aside { visibility: hidden }', timeout: 120000 });
        assert.ok(picture.length > 40000, `${name}: ${picture.length} bytes of picture`); // (a bare ground is a few thousand)
        if (process.env.PICTURES) writeFileSync(path.join(process.env.PICTURES, `${size}-${name.replace(/\W+/g, '-')}.png`), picture);
      }
      assert.deepEqual(page.said, [], `${name} at a ${size}'s size`);
      await page.close();
      console.log(size, name, 'opened');
    }
    await context.close();
  }

  const address = `${base}/examples/from-map.html`,
    askedFor = name => serving.asked.filter(asked => asked === name).length,
    folderOf = page => page.locator('script[type=module]').getAttribute('src');

  // A page kept from before a publish, by a browser that kept its scripts too, and by one that did not.
  for (const keepScripts of [true, false]) {
    Object.assign(serving, { site: first, keepScripts, asked: [] });
    const context = await browser.newContext();
    const before = await openPage(context);
    await before.goto(address);
    await drawn(before);
    await before.close();
    Object.assign(serving, { site: second, asked: [] });
    const after = await openPage(context);
    await after.goto(address);
    await after.locator(`script[src*="${keepScripts ? folder : secondFolder}"]`).waitFor({ state: 'attached' });
    await drawn(after);
    if (!keepScripts) assert.ok(askedFor(`/${folder}/from-map.js`) > 0, 'the kept page asked for the files that are gone');
    console.log(`opened again after a publish, scripts ${keepScripts ? 'kept' : 'not kept'}: ${await folderOf(after)}`);
    await context.close();
  }

  // A world's title stands with its picture before anything else has come, and nothing else speaks beside it.
  for (const [size, options] of Object.entries(sizes)) {
    const context = await browser.newContext(options),
      titled = pages.filter(name => readFileSync(path.join(first, 'examples', name), 'utf8').includes('id="t-sky"'));
    assert.ok(titled.length > 3, `${titled}`);
    serving.site = first;
    for (const name of titled) {
      const page = await openPage(context);
      await page.route(`**/${folder}/**`, () => {}); // its scripts are on their way for ever
      await page.goto(`${base}/examples/${name}`, { waitUntil: 'commit' });
      await page.locator('.tt-page canvas').waitFor();
      const seen = await page.evaluate(() => {
        const canvas = document.querySelector('.tt-page canvas'),
          pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data,
          colours = new Set();
        for (let i = 0; i < pixels.length; i += 4004) colours.add(pixels.subarray(i, i + 3).join());
        return {
          colours: colours.size,
          wide: canvas.clientWidth,
          words: document.body.innerText,
          bar: document.querySelector('.ld-bar span').textContent,
        };
      });
      assert.ok(seen.colours > 40, `${name}: ${seen.colours} colours in its picture`);
      assert.equal(seen.wide, options.viewport.width);
      assert.equal(seen.words.match(/Opening the page/g).length, 1, `${name}: ${seen.words}`);
      assert.equal(seen.bar, 'Opening the page');
      assert.equal(await notice(page).isVisible(), false);
      if (process.env.PICTURES)
        await page.screenshot({ path: path.join(process.env.PICTURES, `${size}-title-${name.replace(/\W+/g, '-')}.png`) });
      await page.close();
    }
    await context.close();
    console.log(`${size}: the titles stand before a script has come: ${titled.join(', ')}`);
  }

  // While a world tells on a bar how far it has come, the page's own notice says nothing: two lines would lie over each other.
  {
    const context = await browser.newContext(),
      page = await openPage(context);
    await page.setContent(readFileSync(new URL('../scripts/page-opening.html', import.meta.url), 'utf8'));
    const colour = () => notice(page).evaluate(element => getComputedStyle(element).color);
    assert.notEqual(await colour(), 'rgba(0, 0, 0, 0)');
    await page.evaluate(html => document.body.insertAdjacentHTML('beforeend', html), loadingBarHtml());
    assert.equal(await colour(), 'rgba(0, 0, 0, 0)', 'the bar tells it alone');
    await context.close();
  }

  // A page whose files stay away: it asks once more, then says so, and its button opens it when they are back.
  Object.assign(serving, { site: second, asked: [] });
  renameSync(path.join(second, secondFolder), path.join(second, 'away'));
  const context = await browser.newContext(sizes.phone),
    page = await openPage(context);
  await page.goto(address);
  const again = page.getByRole('button', { name: 'Try again' });
  await again.waitFor();
  if (process.env.PICTURES) await page.screenshot({ path: path.join(process.env.PICTURES, 'failed.png') });
  await page.waitForTimeout(3000);
  assert.equal(askedFor(`/${secondFolder}/from-map.js`), 2, 'its script is asked for twice, not in a loop');
  assert.match(await notice(page).innerText(), /could not be opened/);
  renameSync(path.join(second, 'away'), path.join(second, secondFolder));
  await again.click();
  await drawn(page);
  console.log('files gone: said so after one more try, and opened by its button');
} finally {
  await browser?.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
