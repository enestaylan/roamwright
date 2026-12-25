// Ground-cover clearing disc verification runner built on a Roamwright page driver.
// Finds a nearby bush whose shader supports clearing discs, shoots before and after pressing a disc round it,
// and fails if the bush remains unchanged.
'use strict';
const path = require('path');

/**
 * Parses CLI arguments for `runScrubClear`: `[land]`.
 *
 * @param {string[]} [argv=[]]
 * @returns {{ land: string }}
 */
function parseScrubClearArgs(argv = []) {
  return { land: argv[0] || '' };
}

/**
 * Computes the fraction of pixels inside the center rectangle (`x in [0.3..0.7)`, `y in [0.25..0.85)`)
 * whose RGB L1 difference exceeds `threshold`.
 *
 * @param {Uint8Array|Uint8ClampedArray} rgbaA First RGBA image buffer.
 * @param {Uint8Array|Uint8ClampedArray} rgbaB Second RGBA image buffer.
 * @param {number} width Image width in pixels.
 * @param {number} height Image height in pixels.
 * @param {number} [threshold=36] Sum-of-channels RGB difference threshold.
 * @returns {number}
 */
function computeCenterDiffShare(rgbaA, rgbaB, width, height, threshold = 36) {
  let changed = 0,
    total = 0;
  for (let y = Math.floor(height * 0.25); y < height * 0.85; y++)
    for (let x = Math.floor(width * 0.3); x < width * 0.7; x++) {
      const i = (y * width + x) * 4;
      total++;
      if (Math.abs(rgbaA[i] - rgbaB[i]) + Math.abs(rgbaA[i + 1] - rgbaB[i + 1]) + Math.abs(rgbaA[i + 2] - rgbaB[i + 2]) > threshold)
        changed++;
    }
  return total ? changed / total : 0;
}

/**
 * Finds the nearest instanced ground-cover bush whose material includes `shaderTag` in `customProgramCacheKey()`.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, shaderTag?: string, minVertices?: number, minDistance?: number }} arg
 * @returns {{ d: number, x: number, y: number, z: number } | null}
 */
function findClearingBushInPage({ debug, shaderTag = 'leaf-mass', minVertices = 300, minDistance = 12 }) {
  const app = window[debug];
  const V = app.camera.position.constructor;
  const at = app.camera.position;
  const spot = new V();
  const copy = new app.THREE.Matrix4();
  let best = null;
  const near = (x, y, z) => {
    const d = Math.hypot(x - at.x, z - at.z);
    if (d > minDistance && (!best || d < best.d)) best = { d, x, y, z };
  };
  app.scene.traverse(mesh => {
    if (mesh.plants && mesh.material.customProgramCacheKey().includes(shaderTag)) {
      // a stand drawn as one (rendering/plants/plant-stand.js): those of its plants that were seen last
      for (const plant of mesh.plants.chosen()) {
        const [x, y, z] = mesh.plants.plantAt(plant.at);
        spot.set(x, y, z).applyMatrix4(mesh.matrixWorld);
        near(spot.x, spot.y, spot.z);
      }
      return;
    }
    if (!mesh.isInstancedMesh || !mesh.count || !mesh.material?.customProgramCacheKey?.().includes(shaderTag)) return;
    if (mesh.geometry.attributes.position.count < minVertices) return;
    for (let i = 0; i < mesh.count; i += 3) {
      mesh.getMatrixAt(i, copy);
      spot.setFromMatrixPosition(copy).applyMatrix4(mesh.matrixWorld);
      near(spot.x, spot.y, spot.z);
    }
  });
  return best;
}

/**
 * Places the visitor and inspect camera facing a bush and optionally presses a clearing disc round it.
 * Passed to `page.evaluate`; must remain self-contained.
 *
 * @param {{ debug: string, bush: { x: number, y: number, z: number }, pressed: boolean, radius?: number }} arg
 */
function poseScrubShotInPage({ debug, bush, pressed, radius = 1.6 }) {
  const app = window[debug];
  if (typeof document !== 'undefined') for (const el of document.body.children) if (el.id !== 'c') el.style.visibility = 'hidden';
  app.holdQuality(true);
  app.env.flow = false;
  app.state.mode = 'play';
  app.placePlayer(bush.x + 4, bush.z + 3, 0);
  app.env.time = 0.5;
  app.state.mode = 'inspect';
  app.camera.position.set(bush.x + 3.2, bush.y + 1.5, bush.z + 2.4);
  app.camera.lookAt(bush.x, bush.y + 0.5, bush.z);
  const discs = app.pressGrass(pressed ? 1 : 0);
  if (pressed) discs[0].set(bush.x, bush.z, radius);
}

/**
 * Verifies that pressing a ground-cover clearing disc clears a nearby bush and saves before/after stills
 * (`<OUT>/scrub-stands.jpg` and `<OUT>/scrub-cleared.jpg`).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.argv=[]]
 * @param {number} [options.minChanged=0.04] Minimum center-frame changed pixel share required to pass.
 * @returns {Promise<{ passed: boolean, changed: number, bush: object | null }>}
 */
async function runScrubClear(driver, { argv = [], minChanged = 0.04 } = {}) {
  const { land } = parseScrubClearArgs(argv);
  const debug = driver.contract;
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const url = driver.BASE + (land ? '?land=' + land : '');
  await driver.enter(page, url, { waitUntil: 'load', titledMs: 180000 });
  await page.waitForTimeout(1500);

  const settle = () =>
    page.evaluate(async d => {
      const app = window[d];
      const wait = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0; i < 24; i++) {
        await app.bench(3);
        await wait(75);
        if (i >= 8 && (!app.quarters || app.quarters.every(q => !q.job))) break;
      }
    }, debug);

  const bush = await page.evaluate(findClearingBushInPage, { debug });
  if (!bush) {
    console.log('FAILED no bush of the ground cover has a material that clears in scenes');
    await browser.close();
    return { passed: false, changed: 0, bush: null };
  }

  const shot = async (stem, pressed) => {
    await page.evaluate(poseScrubShotInPage, { debug, bush, pressed });
    await settle();
    await page.evaluate(
      ([d, b]) => {
        const app = window[d];
        app.state.measuring = true;
        app.camera.position.set(b.x + 3.2, b.y + 1.5, b.z + 2.4);
        app.camera.lookAt(b.x, b.y + 0.5, b.z);
        app.draw();
        app.draw();
      },
      [debug, bush],
    );
    const canvas = page.locator(driver.canvasSelector || '#c');
    const png = await canvas.screenshot({ type: 'png' });
    await canvas.screenshot({ path: path.join(driver.OUT, stem + '.jpg'), type: 'jpeg', quality: 85 });
    await page.evaluate(d => {
      window[d].state.measuring = false;
    }, debug);
    return png.toString('base64');
  };

  const stands = await shot('scrub-stands', false);
  const cleared = await shot('scrub-cleared', true);
  const changed = await page.evaluate(
    async ([a, b]) => {
      const pixels = async b64 => {
        const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        const ctx2d = c.getContext('2d');
        ctx2d.drawImage(bmp, 0, 0);
        return { w: bmp.width, h: bmp.height, d: ctx2d.getImageData(0, 0, bmp.width, bmp.height).data };
      };
      const A = await pixels(a);
      const B = await pixels(b);
      let n = 0,
        of = 0;
      for (let y = Math.floor(A.h * 0.25); y < A.h * 0.85; y++)
        for (let x = Math.floor(A.w * 0.3); x < A.w * 0.7; x++) {
          const i = (y * A.w + x) * 4;
          of++;
          if (Math.abs(A.d[i] - B.d[i]) + Math.abs(A.d[i + 1] - B.d[i + 1]) + Math.abs(A.d[i + 2] - B.d[i + 2]) > 36) n++;
        }
      return n / of;
    },
    [stands, cleared],
  );
  await page.evaluate(d => window[d].pressGrass(0), debug);
  const passed = changed > minChanged;
  console.log(
    `scrub-clear: a bush ${bush.d.toFixed(0)} m off, ${(changed * 100).toFixed(1)}% of the frame's middle changed when its ground was pressed`,
  );
  console.log(passed ? 'PASSED the bush is gone from a pressed disc' : 'FAILED the bush still stands in a pressed disc');
  await browser.close();
  return { passed, changed, bush };
}

module.exports = {
  computeCenterDiffShare,
  findClearingBushInPage,
  parseScrubClearArgs,
  poseScrubShotInPage,
  runScrubClear,
};
