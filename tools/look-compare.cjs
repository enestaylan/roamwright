// Single-page A/B frame diffing (`runAB`) and temporal steadiness / flicker checking (`runSteady`),
// plus pure RGBA pixel diff helpers usable in both Node tests and Chromium pages.
'use strict';
const fs = require('fs');

/**
 * Compares two RGBA8 frames of the same size, counting pixels whose max RGB channel difference exceeds `threshold`
 * and returning the bounding box of all differing pixels.
 *
 * @param {Uint8Array|Uint8ClampedArray} rgbaA
 * @param {Uint8Array|Uint8ClampedArray} rgbaB
 * @param {number} width
 * @param {number} height
 * @param {number} [threshold=2]
 * @returns {{ pixels: number, width: number, differ: number, most: number, box: number[]|null }}
 */
function diffRgbaFrames(rgbaA, rgbaB, width, height, threshold = 2) {
  let differ = 0,
    most = 0,
    x0 = 1e9,
    x1 = -1,
    y0 = 1e9,
    y1 = -1;
  const total = width * height;
  for (let i = 0; i < total * 4; i += 4) {
    const d = Math.max(Math.abs(rgbaA[i] - rgbaB[i]), Math.abs(rgbaA[i + 1] - rgbaB[i + 1]), Math.abs(rgbaA[i + 2] - rgbaB[i + 2]));
    if (d > threshold) {
      differ++;
      const p = i / 4,
        x = p % width,
        y = (p - x) / width;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (d > most) most = d;
  }
  return {
    pixels: total,
    width,
    differ,
    most,
    box: differ ? [x0, y0, x1, y1] : null,
  };
}

/**
 * Measures per-pixel temporal luminance range across a sequence of RGBA8 frames inside a normalized rectangle
 * `[fx0, fy0, fx1, fy1]`.
 *
 * @param {Array<Uint8Array|Uint8ClampedArray>} frames
 * @param {number} width
 * @param {number} height
 * @param {[number, number, number, number]} rect Fractional `[x0, y0, x1, y1]`.
 * @returns {{ pixels: number, over8: number, over24: number, most: number, share8: string, share24: string }}
 */
function measureFrameSteadiness(frames, width, height, rect) {
  const [fx0, fy0, fx1, fy1] = rect,
    x0 = Math.round(fx0 * width),
    x1 = Math.round(fx1 * width),
    y0 = Math.round(fy0 * height),
    y1 = Math.round(fy1 * height);
  let over8 = 0,
    over24 = 0,
    most = 0,
    n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      let lo = 255,
        hi = 0;
      for (const frame of frames) {
        const v = (frame[i] + frame[i + 1] + frame[i + 2]) / 3;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      const d = hi - lo;
      n++;
      if (d > 8) over8++;
      if (d > 24) over24++;
      if (d > most) most = d;
    }
  }
  return {
    pixels: n,
    over8,
    over24,
    most: Math.round(most),
    share8: +((over8 / n) * 100).toFixed(2) + '%',
    share24: +((over24 / n) * 100).toFixed(3) + '%',
  };
}

/**
 * Draws the same view before and after a single-page setting or shader cut change, saving `<OUT>/<name>-a.jpg`
 * and `<OUT>/<name>-b.jpg` and printing pixel diff counts.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.name Output filename stem.
 * @param {string} options.view Script setting up the view.
 * @param {string} options.change Script switching the setting or shader cut.
 * @param {string} [options.address='']
 * @param {Array<string[]>} [options.cuts=[]] Optional shader cuts (`[holds, where, glsl]`).
 * @param {string} [options.quality='high']
 * @param {string|number} [options.hour='']
 */
async function runAB(driver, { name, view, change, address = '', cuts = [], quality = 'high', hour = '' }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1728, height: 1117 } });
  await driver.applyStorage(ctx, { quality });
  if (cuts.length) await ctx.addInitScript(driver.installCuts, cuts);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(4000);
  if (cuts.length) console.log('cuts made in', JSON.stringify(await page.evaluate(() => window.cutsMade)), 'fragment shaders');
  await page.evaluate(
    ([d, v, hr]) => {
      const app = window[d];
      app.holdQuality(true);
      app.env.flow = false;
      if (hr) app.env.time = +hr;
      app.state.mode = 'inspect';
      window.setCut &&= window.setCut.bind(null, app.renderer.getContext(), app.renderer.info.programs);
      return (0, eval)(v);
    },
    [driver.contract, view, String(hour)],
  );
  await page.waitForTimeout(5000);
  const still = async tag => {
    await page.waitForTimeout(700);
    const b = await page.locator(driver.canvasSelector).screenshot({ type: 'png' });
    await page.locator(driver.canvasSelector).screenshot({ path: `${driver.OUT}/${name}-${tag}.jpg`, type: 'jpeg', quality: 85 });
    return b.toString('base64');
  };
  const canvasId = driver.canvasSelector.replace(/^#/, '');
  await page.evaluate(
    ([d, cId]) => {
      const app = window[d];
      for (const el of document.body.children) if (el.id !== cId) el.style.visibility = 'hidden';
      app.state.measuring = true;
      window.drawSettled = () => {
        for (let i = 0; i < 16; i++) app.draw();
      };
      window.drawSettled();
    },
    [driver.contract, canvasId],
  );
  const a = await still('a');
  await page.evaluate(
    ([d, c]) => {
      const app = window[d];
      app.partA = app.mirror?.rt && app.mirror.rt.scissor.toArray().join(',');
      return Promise.resolve((0, eval)(c)).then(() => window.drawSettled());
    },
    [driver.contract, change],
  );
  const b = await still('b');
  const diff = await page.evaluate(
    async ([d, aB64, bB64, fnSrc]) => {
      const app = window[d],
        diffFrames = (0, eval)('(' + fnSrc + ')');
      const px = async s => {
        const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
        const c = new OffscreenCanvas(bmp.width, bmp.height),
          g = c.getContext('2d');
        g.drawImage(bmp, 0, 0);
        return { w: bmp.width, h: bmp.height, data: g.getImageData(0, 0, bmp.width, bmp.height).data };
      };
      const A = await px(aB64),
        B = await px(bB64),
        res = diffFrames(A.data, B.data, A.w, A.h, 2);
      return {
        ...res,
        partA: app.partA,
        part: app.mirror?.rt && [app.mirror.rt.width, app.mirror.rt.height, ...app.mirror.rt.scissor.toArray()],
      };
    },
    [driver.contract, a, b, diffRgbaFrames.toString()],
  );
  console.log(name, JSON.stringify(diff));
  await browser.close();
  return diff;
}

/**
 * Compares two image files by decoding them in the driver's Chromium, using the same RGB threshold as {@link diffRgbaFrames}.
 * This is for two builds' saved stills: it needs no image package and preserves the original pixels rather than comparing file bytes.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.a First image filename.
 * @param {string} options.b Second image filename.
 * @returns {Promise<{ pixels: number, width: number, differ: number, most: number, box: number[]|null }>}
 */
async function diffImageFiles(driver, { a, b }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const page = await browser.newPage();
    return await page.evaluate(
      async ([a64, b64, fnSrc]) => {
        const diffFrames = (0, eval)('(' + fnSrc + ')');
        const decode = async data => {
          const bitmap = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + data)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height),
            context = canvas.getContext('2d');
          context.drawImage(bitmap, 0, 0);
          return { width: bitmap.width, height: bitmap.height, pixels: context.getImageData(0, 0, bitmap.width, bitmap.height).data };
        };
        const first = await decode(a64),
          second = await decode(b64);
        if (!first.height || first.width !== second.width || first.height !== second.height)
          throw new Error('saved stills must have the same nonzero dimensions');
        return diffFrames(first.pixels, second.pixels, first.width, first.height, 2);
      },
      [fs.readFileSync(a).toString('base64'), fs.readFileSync(b).toString('base64'), diffRgbaFrames.toString()],
    );
  } finally {
    await browser.close();
  }
}

/**
 * Checks whether a fixed view holds still over multiple frames, reporting pixels whose luminance drifts by >8 or >24
 * of 255 and optionally writing a red-highlighted diff map.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.address Route address.
 * @param {string} options.view Script setting up the view.
 * @param {string} options.rect Comma-separated fractional rectangle `'x0,y0,x1,y1'`.
 * @param {number} [options.frames=6]
 * @param {boolean} [options.still=false] Also freezes wind drift (`windU.uWindDrift`).
 * @param {string} [options.mapName=''] When set, saves `steady-<mapName>-map.png` and `steady-<mapName>-0.png`.
 */
async function runSteady(driver, { address, view, rect, frames = 6, still = false, mapName = '' }) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 1728, height: 1117 } });
  await driver.applyStorage(ctx, { quality: 'high', muted: '1' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300)));
  await driver.enter(page, driver.routeUrl(address));
  await page.waitForTimeout(4000);
  await page.evaluate(
    ([d, v]) => {
      const app = window[d];
      app.holdQuality(true);
      app.env.flow = false;
      app.state.mode = 'inspect';
      return (0, eval)(v);
    },
    [driver.contract, view],
  );
  if (still) {
    await page.evaluate(d => {
      const drift = window[d].windU.uWindDrift.value,
        [x, y] = [drift.x, drift.y];
      for (const [k, v] of [
        ['x', x],
        ['y', y],
      ])
        Object.defineProperty(drift, k, { get: () => v, set() {} });
    }, driver.contract);
  }
  await page.waitForTimeout(6000);
  const canvasId = driver.canvasSelector.replace(/^#/, '');
  await page.evaluate(cId => {
    for (const el of document.body.children) if (el.id !== cId) el.style.visibility = 'hidden';
  }, canvasId);
  const shots = [];
  for (let i = 0; i < +frames; i++) {
    await page.waitForTimeout(400);
    shots.push((await page.locator(driver.canvasSelector).screenshot({ type: 'png' })).toString('base64'));
  }
  const rectNums = typeof rect === 'string' ? rect.split(',').map(Number) : rect;
  const res = await page.evaluate(
    async ([shotList, rectArr, mapped, fnSrc]) => {
      const measure = (0, eval)('(' + fnSrc + ')');
      const px = async s => {
        const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
        const c = new OffscreenCanvas(bmp.width, bmp.height),
          g = c.getContext('2d');
        g.drawImage(bmp, 0, 0);
        return { w: bmp.width, h: bmp.height, d: g.getImageData(0, 0, bmp.width, bmp.height).data };
      };
      const all = [];
      for (const s of shotList) all.push(await px(s));
      const { w, h } = all[0];
      const counts = measure(
        all.map(a => a.d),
        w,
        h,
        rectArr,
      );
      if (!mapped) return { counts };
      const m = new OffscreenCanvas(w, h),
        mg = m.getContext('2d'),
        img = mg.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        let lo = 255,
          hi = 0;
        for (const a of all) {
          const v = (a.d[i * 4] + a.d[i * 4 + 1] + a.d[i * 4 + 2]) / 3;
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        const d = Math.min(255, (hi - lo) * 12),
          b = all[0].d[i * 4 + 1] * 0.5;
        img.data[i * 4] = Math.max(d, b);
        img.data[i * 4 + 1] = b;
        img.data[i * 4 + 2] = b;
        img.data[i * 4 + 3] = 255;
      }
      mg.putImageData(img, 0, 0);
      const buf = new Uint8Array(await (await m.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      return { counts, map: btoa(bin) };
    },
    [shots, rectNums, !!mapName, measureFrameSteadiness.toString()],
  );
  console.log(address, still ? "with the wind's drift held" : '', JSON.stringify(res.counts));
  if (mapName) {
    fs.writeFileSync(`${driver.OUT}/steady-${mapName}-map.png`, Buffer.from(res.map, 'base64'));
    fs.writeFileSync(`${driver.OUT}/steady-${mapName}-0.png`, Buffer.from(shots[0], 'base64'));
    console.log('saved', `steady-${mapName}-map`);
  }
  await driver.closeBrowser(browser);
  return res.counts;
}

module.exports = {
  diffRgbaFrames,
  diffImageFiles,
  measureFrameSteadiness,
  runAB,
  runSteady,
};
