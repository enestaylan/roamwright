// Single-page preset-figure cost toggles (`runPresetParts`), headless phone preset/memory benchmarking
// (`runPhoneCost`), and uncapped vsync-off display-loop benchmarking (`runUncapped`).
'use strict';
const path = require('path');
const { phoneContextOptions } = require('./stills.cjs');

/**
 * Toggles individual quality-preset figures on one page at a fixed camera point and measures the GPU frame time
 * gained, draw calls, and triangles for each figure.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.address Route address.
 * @param {[number, number, number, number, number]} options.point `[x, z, up, yaw, pitch]`.
 * @param {{ width: number, height: number }} [options.viewport={ width: 1920, height: 1080 }]
 * @param {number} [options.dsf=2]
 * @param {number} [options.hour=8/24]
 */
async function runPresetParts(driver, { address, point, viewport = { width: 1920, height: 1080 }, dsf = 2, hour = 8 / 24 }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf });
  await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
  await driver.enter(page, driver.routeUrl(address), { waitUntil: 'load', direct: true });
  await page.waitForTimeout(3000);
  const out = await page.evaluate(
    async ([d, [x, z, up, yaw, pitch], vp, ratio, hr]) => {
      const g = window[d],
        q = g.quality,
        wait = ms => new Promise(r => setTimeout(r, ms));
      g.holdQuality(true);
      g.holdSize(vp.width, vp.height, ratio);
      g.setFly(true);
      g.env.flow = false;
      g.env.time = hr;
      const place = () => {
        g.placePlayer(x, z, yaw);
        g.player.y = g.space.ground(x, z) + up;
        g.player.pitch = pitch;
      };
      const settle = async n => {
        for (let k = 0; k < n; k++) {
          await g.bench(3);
          await wait(90);
          place();
        }
      };
      const best = async () => {
        await g.bench(6);
        let m = null;
        for (let i = 0; i < 3; i++) {
          const b = await g.bench(14);
          if (!m || b.ms < m.ms) m = b;
        }
        return m;
      };
      place();
      await settle(30);
      const res = {},
        base = await best();
      res.high = [base.ms, base.calls, base.tris];
      const tryIt = async (name, set, back, n = 45) => {
        set();
        await settle(n);
        const b = await best();
        res[name] = [+(base.ms - b.ms).toFixed(2), b.calls, b.tris];
        back();
        await settle(n);
      };
      const far = q.housesFar;
      await tryIt(
        'noHousesFar',
        () => (q.housesFar = null),
        () => (q.housesFar = far),
      );
      await tryIt(
        'housesFarRise2',
        () => (q.housesFar = { ...far, rise: 2 }),
        () => (q.housesFar = far),
      );
      await tryIt(
        'houses90',
        () => (q.houses = 90),
        () => (q.houses = 160),
      );
      await tryIt(
        'houses90noFar',
        () => {
          q.houses = 90;
          q.housesFar = null;
        },
        () => {
          q.houses = 160;
          q.housesFar = far;
        },
      );
      await tryIt(
        'townRise0',
        () => (q.townRise = 0),
        () => (q.townRise = 1),
      );
      await tryIt(
        'lod09',
        () => (q.lodScale = 0.9),
        () => (q.lodScale = 1),
      );
      await tryIt(
        'treeHi40',
        () => (q.treeHi = 40),
        () => (q.treeHi = 75),
      );
      await tryIt(
        'trees1000x08',
        () => {
          q.treeDist = 1000;
          q.treeDensity = 0.8;
        },
        () => {
          q.treeDist = 1150;
          q.treeDensity = 1;
        },
      );
      const sun = g.sun;
      await tryIt(
        'shadow1024',
        () => {
          sun.shadow.mapSize.set(1024, 1024);
          sun.shadow.map?.dispose();
          sun.shadow.map = null;
        },
        () => {
          sun.shadow.mapSize.set(2048, 2048);
          sun.shadow.map?.dispose();
          sun.shadow.map = null;
        },
        10,
      );
      const again = await best();
      res.highAgain = again.ms;
      return res;
    },
    [driver.contract, point, viewport, dsf, hour],
  );
  for (const k in out) console.log(k.padEnd(16), JSON.stringify(out[k]));
  await browser.close();
  return out;
}

/**
 * Measures a view's frame time, draw calls, triangles, GPU memory, and optional stills across quality presets under
 * headless phone emulation.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.address Route address.
 * @param {Array<[number, number, number, number, number]>} [options.points=[]]
 * @param {string[]} [options.presets=['medium', 'high']]
 * @param {string} [options.stills=''] Filename prefix for optional stills (`<stills>-<preset>-<n>.jpg`).
 * @param {number} [options.hour=8/24]
 */
async function runPhoneCost(driver, { address, points = [], presets = ['medium', 'high'], stills = '', hour = 8 / 24 }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext(phoneContextOptions());
  await driver.applyStorage(ctx, { muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
  await driver.enter(page, driver.routeUrl(address), { waitUntil: 'load', direct: true });
  await page.waitForTimeout(3000);
  const arrival = await page.evaluate(d => [window[d].player.x, window[d].player.z, window[d].player.yaw], driver.contract);
  const views = points.length
    ? points
    : [
        [arrival[0], arrival[1], 0, arrival[2], 0],
        [arrival[0], arrival[1], 80, arrival[2], -0.35],
        [arrival[0], arrival[1], 300, arrival[2], -0.55],
      ];
  const rows = [];
  for (const preset of presets) {
    const figures = await page.evaluate(
      ([d, p, hr]) => {
        const app = window[d];
        app.chooseQuality(p);
        app.holdQuality(true);
        app.env.flow = false;
        app.env.time = hr;
        return { phone: document.body.classList.contains('phone'), quality: app.state.quality, figures: { ...app.quality } };
      },
      [driver.contract, preset, hour],
    );
    console.log(`${figures.quality}${figures.phone ? '' : ' (NOT taken as a phone)'}  ${JSON.stringify(figures.figures)}`);
    for (let i = 0; i < views.length; i++) {
      const row = await page.evaluate(
        async ([d, [x, z, up, yaw, pitch]]) => {
          const g = window[d],
            wait = ms => new Promise(r => setTimeout(r, ms));
          g.setFly(up > 0);
          const place = () => {
            g.placePlayer(x, z, yaw);
            if (up > 0) g.player.y = g.space.ground(x, z) + up;
            g.player.pitch = pitch;
          };
          place();
          for (let k = 0; k < 40; k++) {
            await g.bench(3);
            await wait(90);
            place();
          }
          let best = null;
          for (let n = 0; n < 4; n++) {
            const b = await g.bench(14);
            if (!best || b.ms < best.ms) best = b;
          }
          const held = g.memory?.() ?? {};
          place();
          return {
            at: `${Math.round(x)},${Math.round(z)} +${up} m`,
            px: best.px,
            ms: best.ms,
            calls: best.calls,
            tris: best.tris,
            meshesMB: Math.round(held.meshes / 1e6),
            texturesMB: Math.round(held.textures / 1e6),
            targetsMB: Math.round(held.targets / 1e6),
          };
        },
        [driver.contract, views[i]],
      );
      rows.push({ preset, ...row });
      console.log('  ' + JSON.stringify(row));
      if (stills) {
        await page.waitForTimeout(1500);
        await page.screenshot({ path: path.join(driver.OUT, `${stills}-${preset}-${i + 1}.jpg`), quality: 92 });
        console.log(`  still ${stills}-${preset}-${i + 1}.jpg`);
      }
    }
  }
  await browser.close();
  return rows;
}

/**
 * Measures the page's own `requestAnimationFrame` loop with display vsync disabled, reporting whole-frame ms,
 * pass deltas (mirror, shadows, bloom), and `bench()` comparison at each requested device scale factor.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {number[]} [options.dsfs=[2, 1]]
 * @param {number} [options.hour=0.715]
 * @param {string} [options.quality='high']
 * @param {{ width: number, height: number }} [options.viewport={ width: 1728, height: 1117 }]
 */
async function runUncapped(driver, { dsfs = [2, 1], hour = 0.715, quality = 'high', viewport = { width: 1728, height: 1117 } } = {}) {
  const browser = await driver.chromium.launch({
    executablePath: driver.shell,
    ...driver.GPU,
    args: [...driver.GPU.args, '--disable-frame-rate-limit', '--disable-gpu-vsync'],
  });
  const results = [];
  for (const dsf of dsfs) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf });
    await driver.applyStorage(ctx, { quality });
    const page = await ctx.newPage();
    page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
    await driver.enter(page, driver.routeUrl(''));
    await page.waitForTimeout(4000);
    const out = await page.evaluate(
      async ([d, hr]) => {
        const app = window[d];
        app.holdQuality(true);
        app.uncapFrames?.();
        app.env.flow = false;
        app.env.time = hr;
        app.state.mode = 'inspect';
        const count = ms =>
          new Promise(done => {
            let n = 0;
            const t0 = performance.now();
            const tick = () => {
              n++;
              const t = performance.now();
              if (t - t0 >= ms) done(+((t - t0) / n).toFixed(2));
              else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          });
        await count(3000);
        const best = async () => {
          await count(600);
          let ms = 1e9;
          for (let i = 0; i < 3; i++) ms = Math.min(ms, await count(1500));
          return ms;
        };
        const row = {
          px: app.renderer.domElement.width + 'x' + app.renderer.domElement.height,
          quality: app.state.quality,
          calls: app.renderer.info.render.calls,
        };
        row.whole = await best();
        const without = async (name, off, back) => {
          off();
          row[name] = +(row.whole - (await best())).toFixed(2);
          back();
        };
        if (app.mirror)
          await without(
            'mirror',
            () => (app.mirror.off = true),
            () => (app.mirror.off = false),
          );
        await without(
          'shadows',
          () => (app.renderer.shadowMap.autoUpdate = false),
          () => (app.renderer.shadowMap.autoUpdate = true),
        );
        if (app.post.on)
          await without(
            'bloom',
            () => (app.post.bloom.enabled = false),
            () => (app.post.bloom.enabled = true),
          );
        row.bench = (await app.bench()).ms;
        row.script = (await app.bench()).cpu;
        row.wholeAgain = await best();
        return row;
      },
      [driver.contract, hour],
    );
    results.push({ dsf, ...out });
    console.log('dsf', dsf, JSON.stringify(out));
    await ctx.close();
  }
  await browser.close();
  return results;
}

module.exports = { runPhoneCost, runPresetParts, runUncapped };
