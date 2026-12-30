/**
 * Looks at a page of `examples/` from given places and saves a still of each, with what the page logged and how it ran.
 *
 *   node scripts/page-looks.mjs <page> [look ...] [--out=looks] [--phone] [--size=1600x900] [--wait=4] [--frames[=free]] [--why]
 *     [--press=KeyM,Equal] [--tap=0.5,0.6] [--quality=high] [--holds] [--forms] [--profile] [--layers] [--draws] [--load=90] [--rain[=0.8]]
 *
 * A look is what stands behind `#` or `?` of the page's address (`#view=park`, `?wet`), or behind a folder's (`location/the-old-mill/`), or, for a world of `createWorld`, a place
 * to stand and one to look at: `name:x,y,z>x,y,z@hour`, where `y` counts from the ground. `--frames` counts the frames of three seconds at
 * each look, and `--frames=free` does so without waiting for the screen, which tells what a frame costs, with the megabytes the page's scripts and
 * its shapes hold; `--why` beside it names the functions the longest of them was spent in. `--holds` tells each frame that took over 50 ms since the page opened, and which scripts in it did,
 * `--load` is how many seconds it may take to stand, which on a busy Mac is long; `--layers` leaves out one after another of what the scene holds and tells what a frame costs less without it, the dearest first,
 * `--draws` counts what is drawn in one frame, the calls and the triangles of things of one name together, the shadows apart, which is the same on a busy Mac as on a quiet one,
 * and `--profile` which functions the page's time went to until it stood and then at each look, those they call among them. `--phone` is a phone held upright. `--press` presses keys once the page stands, by their codes, and `--tap` taps (or clicks) at a
 * share of its width and height. The still is taken a second after. `--rain` sets rainfall in a world of `createWorld`, from 0 to 1.
 * `--quality` holds the page at the chosen level for comparing stills or measurements even on a busy machine.
 * `--forms` measures what looks geometric near the eye (tools/natural-forms.cjs), prints the worst first and keeps the whole table beside the still.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import fewCores from '../tools/few-cores.cjs';
import geometryHash from '../tools/geometry-hash.cjs';
import naturalForms from '../tools/natural-forms.cjs';

const root = fileURLToPath(new URL('../', import.meta.url)),
  words = process.argv.slice(2),
  flags = Object.fromEntries(words.filter(word => word.startsWith('--')).map(word => word.slice(2).split('='))),
  [address, ...looks] = words.filter(word => !word.startsWith('--'));
if (!address) throw new Error('page-looks: name a page, as examples/small-world.html');
const isPhone = 'phone' in flags,
  [width, height] = (flags.size ?? (isPhone ? '430x932' : '1600x900')).split('x').map(Number),
  out = flags.out ?? 'looks',
  LOAD = Number(flags.load ?? 90) * 1000, // milliseconds a page may take to stand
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

// In the page: what each kind of thing adds to one frame, by the name of the nearest it lies under that has one.
async function drawnInFrame(most = 45) {
  const { renderer } = window.world,
    draw = renderer.renderBufferDirect,
    rows = new Map(),
    frame = () => new Promise(done => requestAnimationFrame(done));
  await frame();
  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    const { calls, triangles } = renderer.info.render;
    draw.call(this, camera, scene, geometry, material, object, group);
    let named = object;
    while (named && !named.name) named = named.parent;
    const isShadow = /Depth|Distance/.test(material.type) || camera.isOrthographicCamera === true,
      key = `${isShadow ? 'shadow' : 'seen'}  ${named?.name ?? '-'}, ${object.type} of ${material.name || material.type}`,
      row = rows.get(key) ?? { calls: 0, triangles: 0 };
    row.calls += renderer.info.render.calls - calls;
    row.triangles += renderer.info.render.triangles - triangles;
    rows.set(key, row);
  };
  do await frame();
  while (!rows.size); // a page may draw every second frame only
  renderer.renderBufferDirect = draw;
  const all = [...rows].map(([key, row]) => ({ key, ...row })),
    sum = kind =>
      all
        .filter(({ key }) => key.startsWith(kind))
        .reduce((so, row) => [so[0] + row.calls, so[1] + row.triangles], [0, 0])
        .join(' calls, ');
  return [
    `seen ${sum('seen')} triangles; shadow ${sum('shadow')} triangles`,
    ...all
      .sort((a, b) => b.calls * 3000 + b.triangles - a.calls * 3000 - a.triangles)
      .slice(0, most)
      .map(
        ({ key, calls, triangles }) => `  ${String(calls).padStart(4)} calls ${(triangles / 1000).toFixed(0).padStart(6)} thousand  ${key}`,
      ),
  ];
}

// In the page: what a frame costs without each thing of the scene, things of one name together. Between two of them it is measured whole, for a card's clock wanders.
async function costOfLayers(least = 0.15) {
  const { bench } = window.ROAMWRIGHT,
    leastOf = async () => {
      await bench(4); // what was changed is taken up
      const runs = [await bench(16), await bench(16), await bench(16)];
      return runs.reduce((best, run) => (run.ms < best.ms ? run : best));
    },
    { scene, worldGroup = scene } = window.world,
    layers = new Map();
  const file = (thing, name) => {
    const meshes = [];
    thing.traverseVisible(part => part.isMesh && meshes.push(part));
    if (meshes.length) layers.set(name, [...(layers.get(name) ?? []), ...meshes]);
  };
  const nameOf = thing => {
    let inner = thing;
    while (!inner.name && !inner.isMesh && inner.children.length) inner = inner.children[0];
    return inner.name || [inner.material].flat()[0]?.name || `${inner.type} of ${[inner.material].flat()[0]?.type}`;
  };
  for (const group of new Set([scene, worldGroup]))
    for (const child of group.children) if (child !== worldGroup) file(child, nameOf(child));
  const costs = [],
    begins = await leastOf();
  let whole = begins;
  for (const [name, meshes] of layers) {
    const masks = meshes.map(({ layers: { mask } }) => mask);
    for (const mesh of meshes) mesh.layers.disableAll();
    const without = await leastOf();
    meshes.forEach((mesh, i) => (mesh.layers.mask = masks[i]));
    const after = await leastOf(),
      gain = what => (whole[what] + after[what]) / 2 - without[what];
    costs.push({ name, parts: meshes.length, ms: gain('ms'), draw: gain('draw'), tris: gain('tris') });
    whole = after;
  }
  costs.sort((a, b) => b.ms - a.ms);
  return [
    `a frame: ${JSON.stringify(begins)}`,
    ...costs
      .filter(({ ms }) => ms > least)
      .map(({ name, parts, ms, draw, tris }) => `  ${ms.toFixed(2)} ms, ${draw.toFixed(2)} of the script to hand over, ${Math.round(tris / 1000)} thousand faces: ${name} (${parts})`), // prettier-ignore
  ];
}

// What a stretch of a cpu profile was spent in: the functions with the most time under them, in milliseconds, and how much of it was their own.
function spentIn({ nodes, samples, timeDeltas }, [from, to] = [0, Infinity], count = 16) {
  const byId = new Map(nodes.map(node => [node.id, node])),
    parents = new Map(nodes.flatMap(({ id, children = [] }) => children.map(child => [child, id]))),
    spent = new Map();
  let at = 0;
  const nameOf = ({ functionName, url, lineNumber }) =>
    `${functionName || 'a function'}${url ? ` ${url.split('/').at(-1)}:${lineNumber + 1}` : ''}`;
  samples.forEach((sample, i) => {
    at += timeDeltas[i] / 1000;
    if (at < from || at > to) return;
    const time = timeDeltas[i] / 1000,
      names = new Set();
    for (let id = sample; id; id = parents.get(id)) names.add(nameOf(byId.get(id).callFrame));
    for (const name of names) {
      const sum = spent.get(name) ?? { all: 0, self: 0 };
      sum.all += time;
      if (name === nameOf(byId.get(sample).callFrame)) sum.self += time;
      spent.set(name, sum);
    }
  });
  return [...spent]
    .filter(([name]) => !/^\((root|idle)/.test(name))
    .sort(([, a], [, b]) => b.all - a.all)
    .slice(0, count)
    .map(([name, { all, self }]) => `  ${all.toFixed(0)} ms, ${self.toFixed(0)} its own: ${name}`);
}
try {
  const [startup] = await once(createInterface({ input: site.stdout }), 'line'),
    base = 'http://localhost:' + startup.match(/ port (\d+)/)[1] + '/';
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--mute-audio', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
      ...(flags.frames === 'free' ? ['--disable-gpu-vsync', '--disable-frame-rate-limit', '--enable-precise-memory-info'] : [])], // prettier-ignore
  });
  if (!flags.frames && !flags.holds && !flags.profile) fewCores.withFewCores(browser); // a look that times nothing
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
  if (flags.quality)
    // as a visitor's own choice, which a busy machine does not lower: two stills or two figures are of one level
    await page.addInitScript(level => {
      const kept = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        return key.endsWith(':quality') ? level : kept.call(this, key);
      };
    }, flags.quality);
  if ('forms' in flags) await page.addInitScript(geometryHash.keepArraysInPage);
  if ('holds' in flags)
    // each frame that took long from the page's first moment on, and the scripts in it that did
    await page.addInitScript(() => {
      window.heldUp = [];
      new PerformanceObserver(list => window.heldUp.push(...list.getEntries())).observe({ type: 'long-animation-frame', buffered: true });
    });
  const stands = () =>
    page
      .waitForFunction(
        // a world: once its visitor is in, or its title waits for one
        () =>
          window.ROAMWRIGHT
            ? window.ROAMWRIGHT.state.mode === 'play' || !!document.querySelector('.tt-way')?.offsetParent
            : document.querySelector('canvas')?.width > 300,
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
    const { profile } = await profiler.send('Profiler.stop');
    console.log([`${name}: time went to`, ...spentIn(profile, undefined, 45)].join('\n'));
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
        ({ eye, aim, hour, rain }) => {
          const { visitor, camera, ground, sky } = window.world;
          visitor?.end?.();
          window.world.views?.leave();
          if (hour) sky.setHour(Number(hour));
          if (rain) sky.holdRain(rain);
          camera.position.set(eye[0], ground(eye[0], eye[2]) + eye[1], eye[2]);
          camera.lookAt(aim[0], ground(aim[0], aim[2]) + aim[1], aim[2]);
        },
        {
          eye: place[2].split(',').map(Number),
          aim: place[3].split(',').map(Number),
          hour: place[4],
          rain: 'rain' in flags && Number(flags.rain ?? 0.8),
        },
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
    if (flags.frames === 'free') await page.evaluate(() => globalThis.ROAMWRIGHT?.uncapFrames());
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
    console.log(
      name +
        ' PEOPLE ' +
        JSON.stringify(
          await page.evaluate(() => {
            const { camera, people } = window.world,
              eye = camera.position,
              movers = people?.movers ?? [];
            const crowds = people?.crowds,
              list = crowds?.crowds ?? [];
            return {
              eye: eye.toArray().map(v => +v.toFixed(1)),
              keys: Object.keys(people ?? {}),
              movers: movers.map(m => m.figures.length + ':' + m.figures.filter(f => f.out === 1).length),
              groups: crowds?.batches?.batches?.groupCount,
              crowds: list.length,
              ranges: list.map(c =>
                [c.list.length, c.near, Math.round(Math.hypot(eye.x - c.cx, eye.z - c.cz)), Math.round(c.range)].join('/'),
              ),
              near: movers
                .flatMap((m, i) =>
                  m.figures
                    .filter(f => Math.hypot(f.ax - eye.x, f.az - eye.z) < 9 && Math.abs((f.ground ?? 0) - eye.y + 2) < 1.2)
                    .map(f =>
                      [
                        i,
                        f.role,
                        'out' + f.out,
                        'home' + f.home,
                        'in' + f.inRoom,
                        'look' + f.look,
                        'g' + f.ground?.toFixed(2),
                        f.ax.toFixed(1),
                        f.az.toFixed(1),
                        'lift' + f.lift,
                        's' + f.s,
                        'lod' + f.lod,
                      ].join(' '),
                    ),
                )
                .slice(0, 30),
            };
          }),
        ),
    );
    writeFileSync(`${out}/${name}${isPhone ? '-phone' : ''}.jpg`, await page.screenshot({ type: 'jpeg', quality: 86 }));
    if ('draws' in flags) console.log([`${name}:`, ...(await page.evaluate(drawnInFrame))].join('\n'));
    if ('layers' in flags) {
      console.log([`${name}:`, ...(await page.evaluate(costOfLayers))].join('\n'));
    }
    if (isOpen && place) await tellTimes(name);
    if ('forms' in flags) {
      const measured = await naturalForms.measureForms(page);
      writeFileSync(`${out}/${name}.forms.json`, JSON.stringify({ look, ...measured }));
      for (const line of naturalForms.formLines(measured)) console.log(line);
    }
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
