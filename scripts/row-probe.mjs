/**
 * Looks at a page of `examples/` from given places and saves a still of each, with what the page logged and how it ran.
 *
 *   node scripts/page-looks.mjs <page> [look ...] [--out=looks] [--phone] [--size=1600x900] [--wait=4] [--frames[=free]]
 *     [--press=KeyM,Equal] [--tap=0.5,0.6] [--holds]
 *
 * A look is what stands behind `#` or `?` of the page's address (`#view=park`, `?wet`), or, for a world of `createWorld`, a place
 * to stand and one to look at: `name:x,y,z>x,y,z@hour`, where `y` counts from the ground. `--frames` counts the frames of three seconds at
 * each look, and `--frames=free` does so without waiting for the screen, which tells what a frame costs, with the megabytes the page's scripts and
 * its shapes hold. `--holds` tells each frame that took over 50 ms since the page opened, and which scripts in it did. `--phone` is a phone held upright. `--press` presses keys once the page stands, by their codes, and `--tap` taps (or clicks) at a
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
  [width, height] = (flags.size ?? '800x800').split('x').map(Number),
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
        () =>
          window.ROAMWRIGHT ? document.querySelector('canvas')?.dataset.drawn !== undefined : document.querySelector('canvas')?.width > 300,
        null,
        { timeout: LOAD },
      )
      .catch(async error => {
        // what a page that never stood has told, and what it shows
        for (const line of told) console.log(line);
        writeFileSync(`${out}/never-stood.jpg`, await page.screenshot({ type: 'jpeg', quality: 86 }));
        throw error;
      });
  await page.goto(base + address, { timeout: LOAD });
  await stands();
  await page.waitForFunction(() => window.world, null, { timeout: LOAD });
  await page.addStyleTag({ content: 'body > :not(canvas) { opacity: 0 !important }' });
  await page.waitForTimeout(settle);
  const told2 = await page.evaluate(
    ({ spot, seed, looksAt, pick }) => {
      const { world } = window,
        sys = window.probeLife?.crowd ?? world.people?.crowds,
        { camera, visitor } = world;
      visitor?.end?.();
      world.views?.leave();
      const all = sys.crowds.flatMap(c => (c.herd ? [] : c.list)),
        byLook = new Map(),
        variants = sys.batches.batches.variants;
      all.forEach((f, i) => {
        if (!f.fall && variants[f.look]) {
          if (!byLook.has(f.look)) byLook.set(f.look, []);
          byLook.get(f.look).push(i);
        }
      });
      const looks = [...byLook.keys()].sort((a, b) => a - b).filter(l => !looksAt || looksAt.includes(String(l)));
      // (without a spot: where somebody walks, along their way, so that no wall stands between)
      const walker = all
        .filter(f => f.speed > 0.4 && !f.fall && f.ax < 1e4)
        .sort(
          (a, b) =>
            Math.hypot(a.ax - camera.position.x, a.az - camera.position.z) - Math.hypot(b.ax - camera.position.x, b.az - camera.position.z),
        )[pick];
      const at = spot ?? (walker ? [walker.ax, walker.az] : [camera.position.x, camera.position.z - 5]);
      const ground = (x, z) => world.spaces?.active?.ground?.(x, z) ?? world.land?.groundAt?.(x, z) ?? 0;
      window.stage = { at, ids: [], yaw: spot ? 0 : (walker?.yaw ?? 0), gap: spot ? 1.25 : 0.95, heed: true };
      const own = sys.updater.updateCrowds;
      sys.updater.updateCrowds = (...a) => {
        const { at, ids, yaw, gap } = window.stage;
        all.forEach(f => {
          if (Math.hypot(f.ax - at[0], f.az - at[1]) < 12) {
            f.ax += 400;
          }
        });
        ids.forEach((i, k) => {
          const f = all[i],
            u = (k - (ids.length - 1) / 2) * gap;
          f.ax = at[0] + u * Math.cos(yaw);
          f.az = at[1] - u * Math.sin(yaw);
          f.yaw = yaw;
          f.dir = yaw;
          f.speed = 0;
          f.talk = null;
          f.role = variants[f.look].look?.phone ? 'phone' : 'wait';
          f.lays = null;
          if ('ground' in f) f.ground = ground(f.ax, f.az);
          if (f.gaze) f.gaze.heed = 0;
        });
        return own(...a);
      };
      window.cast = Array.from({ length: 24 }, (_, n) => {
        const l = looks[n % looks.length],
          of = byLook.get(l);
        return of[(Math.floor(n / looks.length) * 3 + seed) % of.length];
      });
      let scene = camera;
      while (scene.parent) scene = scene.parent;
      const heads = [world.scene, world.worldGroup, scene].map(o => o?.getObjectByName?.('Crowd near heads')).find(Boolean);
      window.headOf = f => {
        let best = null;
        for (const r of heads?.children ?? []) {
          if (!r.visible) continue;
          const e = r.skeleton.bones[1].matrixWorld.elements,
            d = Math.hypot(e[12] - f.ax, e[14] - f.az);
          if (d < 0.6 && (!best || d < best.d)) best = { d, x: e[12], y: e[13], z: e[14], s: Math.hypot(e[4], e[5], e[6]) };
        }
        return best;
      };
      for (const f of new Set(window.cast.map(i => all[i]))) {
        let kept = f.heed || 0;
        Object.defineProperty(f, 'heed', { configurable: true, get: () => (window.stage.heed ? kept : 0), set: v => (kept = v) });
      }
      window.near = () => window.stage.ids.filter(i => window.headOf(all[i])).length;
      window.lookAt = (k, turn, metres, high, fov, onHead) => {
        const f = all[window.stage.ids[k]],
          h = (variants[f.look].look?.h ?? 1) * (f.s ?? 1),
          g = f.ground ?? ground(f.ax, f.az),
          a = window.stage.yaw + turn,
          c = camera;
        cancelAnimationFrame(window.follow);
        let at = null;
        const go = () => {
          at ??= onHead ? window.headOf(f) : null;
          const [x, y, z] = at ? [at.x, at.y - 0.005 * at.s, at.z] : [f.ax, g + high * h, f.az];
          c.fov = fov;
          c.updateProjectionMatrix();
          c.position.set(x + Math.sin(a) * metres, y + 0.03, z + Math.cos(a) * metres);
          c.lookAt(x, y, z);
          c.updateMatrixWorld();
          window.follow = requestAnimationFrame(go);
        };
        go();
      };
      return {
        yaw: window.stage.yaw,
        looks: looks.length,
        all: all.length,
        at,
        names: looks.map(l => variants[l].name ?? variants[l].look?.name ?? l),
      };
    },
    {
      spot: (flags.spot ?? (address.includes('modern-town') ? '-29,-4.6' : undefined))?.split(',').map(Number),
      seed: +(flags.seed ?? 0),
      looksAt: flags.of?.split(','),
      pick: +(flags.pick ?? 6),
    },
  );
  console.log(JSON.stringify(told2));
  const many = +(flags.many ?? 12),
    hours = (flags.hours ?? '13,18.2').split(',').map(Number),
    what = (flags.what ?? 'h,p,g').split(',');
  for (const hour of hours)
    for (let from = 0; from < many; from += 4) {
      await page.evaluate(
        ({ from, hour, yaw }) => {
          window.world.sky.setHour(hour);
          Object.assign(window.stage, { yaw: yaw ?? window.stage.yaw, ids: window.cast.slice(from, from + 4) });
          window.lookAt(1, 0, 2.8, 1.4, 88);
        },
        { from, hour, yaw: flags.yaw !== undefined ? +flags.yaw : address.includes('modern-town') ? 0.1 : null },
      );
      await page.waitForTimeout(2500);
      await page.waitForFunction(() => window.near() >= 4, null, { timeout: 40000 }).catch(() => told.add('heads missing at ' + from));
      await page.waitForTimeout(1500);
      for (let k = 0; k < 4 && from + k < many; k++)
        for (const w of what) {
          await page.evaluate(
            ({ k, w }) => {
              const v = {
                h: [0.35, 1.5, 1.655, 15],
                f: [0, 1.5, 1.655, 15],
                p: [Math.PI / 2, 0.95, 1.65, 24],
                g: [0.3, 1.5, 0.98, 32],
                m: [0.2, 6.5, 1.5, 12],
                b: [Math.PI + 0.4, 1.6, 1.62, 18],
              }[w];
              window.stage.heed = w === 'h' || w === 'f';
              window.lookAt(k, ...v, 'hfpb'.includes(w));
            },
            { k, w },
          );
          await page.waitForTimeout(w === 'm' ? 1600 : 'hp'.includes(w) ? 1300 : 500);
          writeFileSync(
            `${out}/${w}${hour}-${String(from + k).padStart(2, '0')}.jpg`,
            await page.screenshot({ type: 'jpeg', quality: 93 }),
          );
        }
    }
} finally {
  for (const line of told) console.log(line); // of a page that never stood, too: it says why
  await browser?.close();
  site.kill();
}
