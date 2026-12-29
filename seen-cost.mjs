// node cost.mjs <page with #view> [seconds of wait]: what a frame at 4K goes on, by leaving one thing out at a time and in again
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';
const [address, wait = '12'] = process.argv.slice(2);
const site = spawn('python3', ['-u', 'scripts/serve.py', '0'], {
  env: { ...process.env, SERVE_CERTIFICATE: '' },
  stdio: ['ignore', 'pipe', 'ignore'],
});
const [startup] = await once(createInterface({ input: site.stdout }), 'line'),
  base = 'http://localhost:' + startup.match(/ port (\d+)/)[1] + '/';
const browser = await chromium.launch({
  args: [
    '--mute-audio',
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--disable-gpu-vsync',
    '--disable-frame-rate-limit',
  ],
});
try {
  const page = await (await browser.newContext({ viewport: { width: 3840, height: 2160 } })).newPage();
  page.on('pageerror', e => console.log(e.message));
  await page.goto(base + address);
  await page.waitForFunction(() => document.querySelector('canvas[data-drawn]'), null, { timeout: 90000 });
  await page.waitForTimeout(wait * 1000);
  await page.evaluate(() => window.world.quality.chooseQuality('high'));
  await page.waitForTimeout(6000);
  for (const line of await page.evaluate(async () => {
    const { scene, renderer, quality, picture } = window.world,
      out = [],
      el = renderer.domElement;
    const rate = ms =>
      new Promise(done => {
        let n = 0,
          from = 0;
        const tick = now => {
          if (!from) from = now;
          else n++;
          if (now - from < ms) requestAnimationFrame(tick);
          else done((now - from) / n);
        };
        requestAnimationFrame(tick);
      });
    const all = [];
    scene.traverse(o => {
      if (o.isMesh) all.push(o);
    });
    const isShown = o => {
      for (let p = o; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    const named = o => {
      const path = [];
      for (let p = o; p && p !== scene; p = p.parent) if (p.name) path.push(p.name);
      return path.at(-1) + '/' + (path[0] ?? '');
    };
    const groups = new Map(),
      sets = {};
    for (const o of all.filter(isShown)) {
      const k = named(o);
      (groups.get(k) ?? groups.set(k, []).get(k)).push(o);
    }
    out.push(
      `${el.width}x${el.height} ${quality.getName()}; ${all.filter(isShown).length} meshes shown; shadow every ${JSON.stringify({ shadow: quality.getLevel().shadow, every: quality.getLevel().every })}`,
    );
    const lights = [];
    scene.traverse(o => o.isLight && o.castShadow && lights.push(o));
    const casters = all.filter(o => o.castShadow),
      own = all.filter(o => isShown(o) && Object.hasOwn(o, 'onBeforeShadow')),
      clear = all.filter(o => isShown(o) && [o.material].flat().some(m => m.transparent)),
      cut = all.filter(o => isShown(o) && !o.material.transparent);
    const hide = list => [() => list.forEach(o => (o.layers.mask = 0)), () => list.forEach(o => (o.layers.mask = 1))];
    out.push(`${casters.length} cast, ${own.length} of them by pieces`);
    const tests = {
      'no shadow casters': [() => casters.forEach(o => (o.castShadow = false)), () => casters.forEach(o => (o.castShadow = true))],
      'as before: all things cast whole': [
        () =>
          own.forEach(o => {
            o.wasCast = o.castShadow;
            o.wasShadow = o.onBeforeShadow;
            o.castShadow = true;
            o.onBeforeShadow = () => {};
          }),
        () =>
          own.forEach(o => {
            o.castShadow = o.wasCast;
            o.onBeforeShadow = o.wasShadow;
          }),
      ],
      'no receivers': [() => {}, () => {}],
      'panes away': hide(clear),
      'opaque away': hide(cut),
    };
    for (const [k, list] of [...groups].sort((a, b) => b[1].length - a[1].length).slice(0, 12))
      tests[`${k} (${list.length}) away`] = hide(list);
    if (picture?.post) {
      const post = picture.post;
      if ('aoEnabled' in post) {
        const was = post.aoEnabled;
        tests['no occlusion'] = [() => (post.aoEnabled = false), () => (post.aoEnabled = was)];
      }
    }
    delete tests['no receivers'];
    const sun = lights[0];
    if (sun) tests['sun casts no shadow'] = [() => (renderer.shadowMap.autoUpdate = false), () => (renderer.shadowMap.autoUpdate = true)];
    out.push(
      'post: ' +
        JSON.stringify(Object.fromEntries(Object.entries(picture?.post ?? {}).filter(([, v]) => ['number', 'boolean'].includes(typeof v)))),
    );
    const byStuff = new Map();
    for (const o of all.filter(isShown)) {
      const m = [o.material].flat()[0],
        k = (m.name || m.type) + (m.transparent ? ' see-through' : '');
      (byStuff.get(k) ?? byStuff.set(k, []).get(k)).push(o);
    }
    for (const [k, list] of byStuff)
      if (list.length > 1 || /Physical|Standard/.test(k)) tests[`stuff ${k} (${list.length}) away`] = hide(list);
    tests['nothing changed'] = [() => {}, () => {}];
    const gains = Object.fromEntries(Object.keys(tests).map(k => [k, []])),
      plain = [];
    for (let turn = 0; turn < 5; turn++)
      for (const [k, [off, on]] of Object.entries(tests)) {
        const a = await rate(300);
        off();
        await rate(120);
        const b = await rate(300);
        on();
        await rate(120);
        const c = await rate(300);
        gains[k].push((a + c) / 2 - b);
        plain.push(a);
      }
    const mid = l => l.sort((a, b) => a - b)[l.length >> 1];
    out.push(
      `plain frame, middle ${mid(plain).toFixed(1)} ms, least ${plain[0].toFixed(1)}, most ${plain.at(-1).toFixed(1)}; ${el.width}x${el.height} ${quality.getName()}`,
    );
    for (const [k, l] of Object.entries(gains).sort((a, b) => mid(b[1]) - mid(a[1])))
      out.push(`${mid(l).toFixed(2)} ms (${l[0].toFixed(1)}..${l.at(-1).toFixed(1)}): ${k}`);
    return out;
  }))
    console.log(line);
} finally {
  await browser.close();
  site.kill();
}
