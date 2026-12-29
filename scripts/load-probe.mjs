/**
 * Looks at a page of `examples/` from given places and saves a still of each, with what the page logged and how it ran.
 *
 *   node scripts/page-looks.mjs <page> [look ...] [--out=looks] [--phone] [--size=1600x900] [--wait=4] [--frames[=free]] [--why]
 *     [--press=KeyM,Equal] [--tap=0.5,0.6] [--holds]
 *
 * A look is what stands behind `#` or `?` of the page's address (`#view=park`, `?wet`), or, for a world of `createWorld`, a place
 * to stand and one to look at: `name:x,y,z>x,y,z@hour`, where `y` counts from the ground. `--frames` counts the frames of three seconds at
 * each look, and `--frames=free` does so without waiting for the screen, which tells what a frame costs, with the megabytes the page's scripts and
 * its shapes hold; `--why` beside it names the functions the longest of them was spent in. `--holds` tells each frame that took over 50 ms since the page opened, and which scripts in it did. `--phone` is a phone held upright. `--press` presses keys once the page stands, by their codes, and `--tap` taps (or clicks) at a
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

// What a stretch of a cpu profile was spent in: the functions with the most time under them, the page's own only, in milliseconds.
function spentIn({ nodes, samples, timeDeltas }, [from, to]) {
  const byId = new Map(nodes.map(node => [node.id, node])),
    parents = new Map(nodes.flatMap(({ id, children = [] }) => children.map(child => [child, id]))),
    spent = new Map();
  let at = 0;
  samples.forEach((sample, i) => {
    at += timeDeltas[i] / 1000;
    if (at < from || at > to) return;
    const names = new Set();
    for (let id = sample; id; id = parents.get(id)) {
      const { functionName, url, lineNumber } = byId.get(id).callFrame;
      if (functionName !== '(root)')
        names.add(`${functionName || 'a function'}${url ? ` ${url.split('/').at(-1)}:${lineNumber + 1}` : ''}`);
    }
    for (const name of names) spent.set(name, (spent.get(name) ?? 0) + timeDeltas[i] / 1000);
  });
  return [...spent].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([name, time]) => `  ${time.toFixed(0)} ms ${name}`); // prettier-ignore
}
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
  // with the nearest places it came through
  page.on('pageerror', error =>
    told.add(
      'error: ' +
        (error.stack ?? error.message)
          .split('\n')
          .slice(0, 4)
          .join(' ')
          .replace(/https?:\/\/[^/]+/g, ''),
    ),
  );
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
  // LOAD PROBE: programs' first use and what the start was spent in
  await page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype,
      linkedAt = new WeakMap(),
      used = new WeakSet(),
      cold = Math.random() * 1e6 + 1;
    window.sync = [];
    window.cards = [];
    const src = P.shaderSource;
    P.shaderSource = function (sh, text) {
      return src.call(
        this,
        sh,
        /gl_FragCoord|fragColor|pc_fragColor|out /.test(text) && !/gl_Position/.test(text)
          ? text.replace(/void main\s*\(\s*\)\s*\{/, m => m + ' if (gl_FragCoord.x < -' + cold.toFixed(3) + ') discard; ')
          : text,
      );
    };
    let now_ = null;
    const use = P.useProgram;
    P.useProgram = function (p) {
      now_ = p;
      return use.call(this, p);
    };
    const link = P.linkProgram;
    P.linkProgram = function (p) {
      linkedAt.set(p, performance.now());
      return link.call(this, p);
    };
    for (const name of Object.getOwnPropertyNames(P)) {
      let f;
      try {
        f = P[name];
      } catch {
        continue;
      }
      if (typeof f !== 'function' || ['shaderSource', 'useProgram', 'linkProgram'].includes(name)) continue;
      P[name] = function (...a) {
        const t = performance.now(),
          r = f.apply(this, a),
          d = performance.now() - t;
        if (name.startsWith('draw') && now_ && !used.has(now_)) {
          used.add(now_);
          window.cards.push([Math.round(t), Math.round(linkedAt.get(now_) ?? 0), window.ROAMWRIGHT ? '' : '']);
        }
        if (d > 25)
          window.sync.push([
            Math.round(t),
            Math.round(d),
            name,
            new Error().stack
              .split('\n')
              .slice(2, 14)
              .map(l => l.trim().replace(/at (\S+) .*\/([^/]+)$/, '$1 $2'))
              .filter(l => !/three.module/.test(l))
              .join(' < '),
          ]);
        return r;
      };
    }
  });
  const eye = await context.newCDPSession(page);
  await eye.send('Profiler.enable');
  await eye.send('Profiler.setSamplingInterval', { interval: 1000 });
  await eye.send('Profiler.start');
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
  let isOpen = false;
  for (const look of looks.length ? looks : ['']) {
    const place = look.match(/^([\w-]+):([-\d.,]+)>([-\d.,]+)(?:@([\d.]+))?$/),
      name = place?.[1] ?? (look.replace(/^[#?]/, '').replace(/[^\w.-]+/g, '-') || 'first'),
      began = Date.now();
    if (!place || !isOpen) {
      await page.goto('about:blank');
      await page.goto(base + address + (place ? '' : look), { timeout: LOAD });
      await stands();
      isOpen = true;
      {
        const { profile } = await eye.send('Profiler.stop'),
          t = await page.evaluate(() => ({ now: performance.now(), took: window.world?.took, sync: window.sync, cards: window.cards }));
        console.log('took', JSON.stringify(t.took), 'now', Math.round(t.now));
        for (const l of t.sync) console.log('SYNC', l.join(' ').slice(0, 420));
        console.log('CARDS drawn/linked', t.cards.map(c => c[0] + '/' + c[1]).join(' '));
        const all = (profile.endTime - profile.startTime) / 1000;
        for (let from = 0; from < all; from += 1000) {
          console.log('-- from', from);
          for (const l of spentIn(profile, [from, from + 1000]).slice(0, 12)) console.log(l);
        }
      }
      console.log(`${name}: stands after ${((Date.now() - began) / 1000).toFixed(1)} s`);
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
    let frames = '',
      why = [];
    if ('frames' in flags) {
      const watch = 'why' in flags ? await context.newCDPSession(page) : null;
      await watch?.send('Profiler.enable');
      await watch?.send('Profiler.start');
      const began = await page.evaluate(() => performance.now()),
        { rate, longest, at } = await page.evaluate(
          () =>
            new Promise(done => {
              const from = performance.now();
              let count = 0,
                last = from,
                longest = 0,
                at = from; // when the longest was over
              const tick = now => {
                count++;
                if (now - last > longest) [longest, at] = [now - last, now];
                last = now;
                if (now - from < 3000) requestAnimationFrame(tick);
                else done({ rate: (count * 1000) / (now - from), longest, at });
              };
              requestAnimationFrame(tick);
            }),
        );
      frames = ` ${rate.toFixed(1)} frames a second, the longest ${longest.toFixed(0)} ms`;
      if (watch) {
        const { profile } = await watch.send('Profiler.stop');
        why = spentIn(profile, [at - longest - began, at - began]);
        await watch.detach();
      }
    }
    if (flags.frames === 'free')
      frames += await page.evaluate(() => {
        const shapes = new Set(),
          inMegabytes = bytes => (bytes / 2 ** 20).toFixed(0);
        window.world?.scene?.traverse(({ geometry }) => geometry && [...Object.values(geometry.attributes), geometry.index].forEach(each => each && shapes.add(each.array ?? each.data?.array))); // prettier-ignore
        const held = [...shapes].reduce((sum, each) => sum + (each?.byteLength ?? 0), 0);
        return `, scripts hold ${inMegabytes(performance.memory.usedJSHeapSize)} MB, shapes ${inMegabytes(held)} MB`;
      });
    writeFileSync(`${out}/${name}${isPhone ? '-phone' : ''}.jpg`, await page.screenshot({ type: 'jpeg', quality: 86 }));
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
    for (const line of why) console.log(line);
  }
} finally {
  for (const line of told) console.log(line); // of a page that never stood, too: it says why
  await browser?.close();
  site.kill();
}
