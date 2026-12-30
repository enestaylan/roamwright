/**
 * Tells the pixels a page is drawn with on every screen and level of quality, and the frames it shows, and fails where one passes the
 * engine's limits (`runtime/device/picture-limits.js`, `runtime/frames/frame-cap.js`).
 *
 *   node scripts/drawn-sizes.mjs examples/times-square/index.html [more pages ...] [--levels=high,ultra] [--short]
 *     [--root=.] [--contract=NAME] [--choose=chooseQuality] [--enter=#start]
 *
 * `--short` takes a small screen and the largest alone, for a world that is heavy to open. The last four are for a page that is
 * not the engine's own: the folder it is served from, the name its handles have in the window, the one among them that takes a level, and what is
 * pressed to come in. The browser is freed of its screen's pace, so the frames told are those the page itself holds back to.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { pictureLimit } from '../runtime/device/picture-limits.js';
import { MOST_FRAMES } from '../runtime/frames/frame-cap.js';

const words = process.argv.slice(2),
  pages = words.filter(word => !word.startsWith('--')),
  flag = (name, usual) => words.find(word => word.startsWith(`--${name}=`))?.slice(name.length + 3) ?? usual,
  contract = flag('contract', 'ROAMWRIGHT'),
  choose = `${contract}.${flag('choose', 'world.quality.chooseQuality')}`,
  enter = flag('enter', null),
  LEVELS = flag('levels', 'low,medium,high,ultra').split(','),
  LOAD = 180000; // milliseconds a page may take to stand
const isShort = words.includes('--short'),
  DESKS = [[1280, 720, 1], [1280, 720, 2], [1366, 768, 1], [1920, 1080, 1], [2560, 1440, 1], [3840, 2160, 1], [3008, 1692, 2]].filter(([wide], i, all) => !isShort || wide === 1366 || i === all.length - 1), // prettier-ignore
  PHONES = [
    [430, 932, 3],
    [932, 430, 3],
    [360, 800, 2],
    [800, 360, 2],
  ].filter((_, i) => !isShort || i % 2 === 0);

const fileOf = path => fileURLToPath(new URL(path, import.meta.url)),
  site = spawn('python3', ['-u', fileOf('serve.py'), '0'], {
    cwd: flag('root', fileOf('../')),
    env: { ...process.env, SERVE_CERTIFICATE: '' },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
const faults = [];
let browser;

/** The visitor is in, by the way in where the page waits for one. */
const stands = page =>
  page.waitForFunction(({ name, way }) => {
      if (window.isLeft) return false; // the page that is on its way out
      if (way && window[name]?.state.mode === 'choosing') document.querySelector(way)?.click();
      return window[name]?.state.mode === 'play';
    }, { name: contract, way: enter }, { timeout: LOAD, polling: 500 }); // prettier-ignore

/** The picture's pixels and the frames in three seconds: drawn by the page, and offered by the browser. */
const readPicture = page =>
  page.evaluate(async name => {
    const { info, domElement: canvas } = window[name].renderer;
    dispatchEvent(new Event('resize')); // a tool that changes the density alone tells the page nothing
    await new Promise(done => setTimeout(done, 1500)); // a level that has just been taken
    const from = performance.now();
    let [offered, frames, last] = [0, 0, info.render.frame];
    while (performance.now() - from < 3000) {
      await new Promise(requestAnimationFrame);
      offered++;
      if (info.render.frame !== last) frames++;
      last = info.render.frame;
    }
    const spent = (performance.now() - from) / 1000;
    return { size: [canvas.width, canvas.height], frames: frames / spent, offered: offered / spent };
  }, contract);

async function readDevice(address, screens, isPhone) {
  const [wide, high, density] = screens[0],
    context = await browser.newContext({
      viewport: { width: wide, height: high },
      deviceScaleFactor: density,
      ...(isPhone && { isMobile: true, hasTouch: true }),
    }),
    page = await context.newPage(),
    limit = pictureLimit({ kind: isPhone ? 'phone' : 'desktop' }),
    session = await context.newCDPSession(page);
  await page.goto(address, { timeout: LOAD });
  await stands(page);
  for (const level of LEVELS) {
    await page
      .evaluate(({ take, to, isLeft }) => {
        window.isLeft = isLeft; // the page that comes after this one has no such mark
        take.split('.').reduce((held, name) => held[name], window)(to);
      }, { take: choose, to: level, isLeft: level === 'ultra' }); // prettier-ignore
    await stands(page);
    for (const [width, height, deviceScaleFactor] of screens) {
      await session.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: isPhone });
      const { size, frames, offered } = await readPicture(page),
        [long, short] = size.toSorted((a, b) => b - a),
        name = `${isPhone ? 'phone ' : ''}${width} x ${height} @${deviceScaleFactor}`;
      console.log(`| ${name} | ${level} | ${size.join(' x ')} | ${frames.toFixed(0)} of ${offered.toFixed(0)} |`);
      if (long > Math.max(limit.width, limit.height) || short > Math.min(limit.width, limit.height))
        faults.push(`${address}: ${name}, ${level}: ${size}`);
      // a phone that is held upright has its page turned on its side
      if (long > Math.max(width, height) * deviceScaleFactor + 1 || short > Math.min(width, height) * deviceScaleFactor + 1)
        faults.push(`${address}: ${name}, ${level}: more than the screen, ${size}`);
      if (frames > MOST_FRAMES + 1) faults.push(`${address}: ${name}, ${level}: ${frames.toFixed(1)} frames a second`);
    }
  }
  await context.close();
}

try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line'),
    base = 'http://localhost:' + startup.match(/ port (\d+)/)[1] + '/';
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--mute-audio', '--disable-audio-output', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'], // prettier-ignore
  });
  for (const page of pages) {
    console.log(`\n${page}\n\n| Screen | Level | Drawn | Frames a second, of those the browser offered |\n| --- | --- | --- | --- |`);
    for (const [screens, isPhone] of [[DESKS, false], [PHONES, true]]) await readDevice(new URL(page, base).href, screens, isPhone); // prettier-ignore
  }
} finally {
  await browser?.close();
  site.kill();
}
for (const fault of faults) console.log(`over the limit: ${fault}`);
process.exitCode = faults.length ? 1 : 0;
