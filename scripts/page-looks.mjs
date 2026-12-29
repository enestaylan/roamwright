/**
 * Looks at a page of `examples/` from given places and saves a still of each, with what the page logged and how it ran.
 *
 *   node scripts/page-looks.mjs <page> [look ...] [--out=looks] [--phone] [--size=1600x900] [--wait=4] [--frames[=free]]
 *     [--press=KeyM,Equal] [--tap=0.5,0.6] [--holds] [--profile]
 *
 * A look is what stands behind `#` or `?` of the page's address (`#view=park`, `?wet`), or, for a world of `createWorld`, a place
 * to stand and one to look at: `name:x,y,z>x,y,z@hour`, where `y` counts from the ground. `--frames` counts the frames of three seconds at
 * each look, and `--frames=free` does so without waiting for the screen, which tells what a frame costs, with the megabytes the page's scripts and
 * its shapes hold. `--holds` tells each frame that took over 50 ms since the page opened, and which scripts in it did, and `--profile` which functions the page's
 * time went to until it stood and then at each look, those they call among them. `--phone` is a phone held upright. `--press` presses keys once the page stands, by their codes, and `--tap` taps (or clicks) at a
 * share of its width and height; the still is taken a second after.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url)),
  words = process.argv.slice(2),
  flags = Object.fromEntries(words.filter(word => word.startsWith('--')).map(word => word.slice(2).split('='))),
  [address, ...looks] = words.filter(word => !word.startsWith('--'));
if (!address) throw new Error('page-looks: name a page, as examples/small-world.html');
const isPhone = 'phone' in flags,
  [width, height] = (flags.size ?? (isPhone ? '430x932' : '1600x900')).split('x').map(Number),
  out = flags.out ?? 'looks',
  LOAD = 90000, // milliseconds a page may take to stand
  settle = Number(flags.wait ?? 4) * 1000;
mkdirSync(out, { recursive: true });

// plain http, whatever the shell's own server is told: the browser stands beside it
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
  cwd: root,
  env: { ...process.env, SERVE_CERTIFICATE: '' },
  stdio: ['ignore', 'pipe', 'ignore'], // it tells of every request
});
const told = new Set();
let browser;
try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line'),
    base = 'http://localhost:' + startup.match(/ port (\d+)/)[1] + '/';
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--mute-audio', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
      ...(flags.frames === 'free' ? ['--disable-gpu-vsync', '--disable-frame-rate-limit', '--enable-precise-memory-info'] : [])], // prettier-ignore
  });
  const context = await browser.newContext({
      viewport: { width, height },
      ...(isPhone && { deviceScaleFactor: 2, isMobile: true, hasTouch: true }),
    }),
    page = await context.newPage();
  page.on('pageerror', error => told.add('error: ' + error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type()) && !message.text().includes('ReadPixels'))
      told.add(message.type() + ': ' + message.text());
  });
  page.on('requestfailed', request => told.add(`not loaded: ${request.url()}: ${request.failure()?.errorText}`));
  page.on('response', answer => answer.status() >= 400 && told.add(`not loaded: ${answer.url()}: ${answer.status()}`));
  if ('holds' in flags)
    // each frame that took long from the page's first moment on, and the scripts in it that did
    await page.addInitScript(() => {
      window.heldUp = [];
      new PerformanceObserver(list => window.heldUp.push(...list.getEntries())).observe({ type: 'long-animation-frame', buffered: true });
    });
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
  const stands = () =>
    page
      .waitForFunction(
        () => (window.ROAMWRIGHT ? !!document.querySelector('canvas[data-drawn]') : document.querySelector('canvas')?.width > 300),
        null,
        { timeout: LOAD },
      )
      .catch(async error => {
        // what a page that never stood has told, and what it shows
        for (const line of told) console.log(line);
        writeFileSync(`${out}/never-stood.jpg`, await page.screenshot({ type: 'jpeg', quality: 86 }));
        throw error;
      });
  // Which functions took the page's time since this was last asked: each with all it called, and by itself.
  const profiler = 'profile' in flags ? await page.context().newCDPSession(page) : null;
  if (profiler) await profiler.send('Profiler.enable');
  async function tellTimes(name) {
    if (!profiler) return;
    const { profile } = await profiler.send('Profiler.stop'),
      nodes = new Map(profile.nodes.map(node => [node.id, { ...node, self: 0 }])),
      sums = new Map();
    profile.samples.forEach((id, i) => (nodes.get(id).self += profile.timeDeltas[i] / 1000));
    const walk = (node, above) => {
      const { functionName, url, lineNumber } = node.callFrame,
        key = `${functionName || 'a function'} (${url.split('/').pop()}:${lineNumber + 1})`,
        sum = sums.get(key) ?? { self: 0, all: 0 },
        all = (node.children ?? []).reduce((total, id) => total + walk(nodes.get(id), new Set(above).add(key)), node.self);
      sums.set(key, sum);
      sum.self += node.self;
      if (!above.has(key)) sum.all += all;
      return all;
    };
    walk(nodes.get(profile.nodes[0].id), new Set());
    for (const by of ['self', 'all'])
      console.log(
        `${name}: ms ${by === 'self' ? 'by itself' : 'with all it calls'}: ${[...sums]
          .filter(([key]) => !/^\((idle|root)/.test(key))
          .sort(([, a], [, b]) => b[by] - a[by])
          .slice(0, by === 'self' ? 14 : 40)
          .map(([key, sum]) => `${sum[by].toFixed(0)} ${key}`)
          .join(', ')}`,
      );
    await profiler.send('Profiler.start');
  }
  let isOpen = false;
  for (const look of looks.length ? looks : ['']) {
    const place = look.match(/^([\w-]+):([-\d.,]+)>([-\d.,]+)(?:@([\d.]+))?$/),
      name = place?.[1] ?? (look.replace(/^[#?]/, '').replace(/[^\w.-]+/g, '-') || 'first'),
      began = Date.now();
    if (!place || !isOpen) {
      await page.goto('about:blank');
      if (profiler) await profiler.send('Profiler.start');
      await page.goto(base + address + (place ? '' : look), { timeout: LOAD });
      await stands();
      isOpen = true;
      console.log(`${name}: stands after ${((Date.now() - began) / 1000).toFixed(1)} s`);
      // a world of `createWorld` tells what its steps took, milliseconds
      const took = await page.evaluate(() => window.world?.took ?? null);
      if (took) console.log(`${name}: took ${JSON.stringify(took)}`);
      await tellTimes(name);
    }
    if (place)
      await page.evaluate(
        ({ eye, aim, hour }) => {
          const { visitor, camera, ground, sky } = window.world;
          visitor?.end?.();
          window.world.views?.leave();
          if (hour) sky.setHour(Number(hour));
          camera.position.set(eye[0], ground(eye[0], eye[2]) + eye[1], eye[2]);
          camera.lookAt(aim[0], ground(aim[0], aim[2]) + aim[1], aim[2]);
        },
        { eye: place[2].split(',').map(Number), aim: place[3].split(',').map(Number), hour: place[4] },
      );
    await page.waitForTimeout(settle);
    for (const code of flags.press?.split(',') ?? []) {
      await page.keyboard.press(code);
      await page.waitForTimeout(400); // what it opened is drawn before the next is pressed
    }
    if (flags.tap) {
      const [across, down] = flags.tap.split(',').map(Number);
      await page[isPhone ? 'touchscreen' : 'mouse'][isPhone ? 'tap' : 'click'](across * width, down * height);
    }
    if (flags.press || flags.tap) await page.waitForTimeout(1000);
    let frames = '';
    if ('frames' in flags)
      frames = await page.evaluate(
        () =>
          new Promise(done => {
            const from = performance.now();
            let count = 0,
              last = from,
              longest = 0;
            const tick = now => {
              count++;
              longest = Math.max(longest, now - last);
              last = now;
              if (now - from < 3000) requestAnimationFrame(tick);
              else done(` ${((count * 1000) / (now - from)).toFixed(1)} frames a second, the longest ${longest.toFixed(0)} ms`);
            };
            requestAnimationFrame(tick);
          }),
      );
    if (flags.frames === 'free')
      frames += await page.evaluate(() => {
        const shapes = new Set(),
          inMegabytes = bytes => (bytes / 2 ** 20).toFixed(0);
        window.world?.scene?.traverse(({ geometry }) => geometry && [...Object.values(geometry.attributes), geometry.index].forEach(each => each && shapes.add(each.array ?? each.data?.array))); // prettier-ignore
        const held = [...shapes].reduce((sum, each) => sum + (each?.byteLength ?? 0), 0);
        return `, scripts hold ${inMegabytes(performance.memory.usedJSHeapSize)} MB, shapes ${inMegabytes(held)} MB`;
      });
    writeFileSync(`${out}/${name}${isPhone ? '-phone' : ''}.jpg`, await page.screenshot({ type: 'jpeg', quality: 86 }));
    if (isOpen && place) await tellTimes(name);
    if ('holds' in flags)
      for (const line of await page.evaluate(() =>
        window.heldUp.splice(0).map(({ startTime, duration, renderStart, scripts }) => {
          const drawn = renderStart ? startTime + duration - renderStart : 0,
            by = scripts.toSorted((a, b) => b.duration - a.duration).slice(0, 3);
          return `  at ${(startTime / 1000).toFixed(2)} s held ${duration.toFixed(0)} ms, ${drawn.toFixed(0)} of them to draw: ${by.map(one => `${one.duration.toFixed(0)} ${one.sourceFunctionName || one.invoker} (${one.sourceURL.split('/').pop()})`).join(', ')}`;
        }),
      ))
        console.log(line);
    const data = await page.evaluate(() => ({ ...document.querySelector('canvas[data-drawn], canvas')?.dataset }));
    console.log(`${name}:${frames} ${JSON.stringify(data)}`);
  }
} finally {
  for (const line of told) console.log(line); // of a page that never stood, too: it says why
  await browser?.close();
  site.kill();
}
