// Generic viewport, live-resize, DPR cap, touch-phone, and tablet-rotation check built on a Roamwright page driver.
// Verifies that the WebGL drawing buffer, post-processing scene texture, camera aspect, canvas bounds, and HUD stay
// synchronized across quality presets, desktop display changes, phone viewports, and stale tablet CSS widths.
//
//   const { runViewportCheck } = require('roamwright/tools/viewport-check.cjs');
//   await runViewportCheck(driver, { address: 'location/harbour' });
'use strict';
const assert = require('node:assert/strict');

/**
 * Runs the desktop, phone, and tablet viewport synchronization checks against a built Roamwright page.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string} [options.address=''] Deep-link address to open (empty opens the default land).
 * @param {string[]} [options.presets=['low', 'high']] Quality presets cycled at native 4K on desktop.
 * @param {string} [options.desktopHudSelector='#debug-t'] Selector for the desktop perf/resolution readout.
 * @param {string} [options.hudSelector='#hud'] Selector for the root HUD container.
 * @param {string} [options.closeCardSelector='#card-x'] Selector for the arrival card close button.
 * @param {string} [options.fullscreenButtonSelector='#b-full'] Selector for the fullscreen toggle button.
 * @param {string} [options.turnedClass='turned'] Body class used for rotated phone landscape layout.
 * @param {string} [options.touchNonPhoneSelector='body.touch:not(.phone)'] Selector patched to simulate stale tablet CSS width.
 * @param {{ output?: number, scene?: number }} [options.phoneScale={ output: 1, scene: 1 }] The share of each side the
 *   phone's Medium preset draws at: the output of its render limit, and the scene texture of the output (each within a
 *   pixel of rounding).
 * @param {{ width: number, height: number }} [options.phoneLimit={ width: 1920, height: 1080 }] The most pixels the phone's
 *   output is drawn at, before `phoneScale`; a device with more is fitted into it.
 * @returns {Promise<void>}
 */
async function runViewportCheck(
  driver,
  {
    address = '',
    presets = ['low', 'high'],
    desktopHudSelector = '#debug-t',
    hudSelector = '#hud',
    closeCardSelector = '#card-x',
    fullscreenButtonSelector = '#b-full',
    turnedClass = 'turned',
    touchNonPhoneSelector = 'body.touch:not(.phone)',
    phoneScale = {},
    phoneLimit = { width: 1920, height: 1080 },
  } = {},
) {
  const { BASE, GPU, chromium, shell, contract: debug, enter, applyStorage, routeUrl } = driver;
  const pageUrl = routeUrl(address, { base: BASE, bust: false, extra: 'mute' });
  const browser = await chromium.launch({ executablePath: shell, ...GPU });
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 2,
      screen: { width: 1920, height: 1080 },
    });
    page.on('pageerror', error => console.error(error.message));
    await applyStorage(page, {
      quality: 'medium',
      'quality-scale': JSON.stringify({ name: 'medium', scale: 0.75 }),
    });
    await page.addInitScript(() => {
      // Read the ordinary text path; the metrics worker uses the same formatter.
      HTMLCanvasElement.prototype.transferControlToOffscreen = undefined;
    });
    await page.goto(pageUrl);

    async function ready() {
      await page.waitForFunction(d => window[d]?.state.mode === 'play', debug, { timeout: 180000 });
      await page.evaluate(d => window[d].holdQuality(true), debug);
      await page.waitForFunction(d => window[d].state.debug && window[d].state.frame > 2, debug);
    }

    async function picture(w, h) {
      await page
        .waitForFunction(
          ([d, hudSel, width, height]) => {
            const g = window[d];
            const gl = g.renderer.getContext();
            const image = g.post.final.material.uniforms.tScene.value.image;
            return (
              gl.drawingBufferWidth === width &&
              gl.drawingBufferHeight === height &&
              image.width === width &&
              image.height === height &&
              document.querySelector(hudSel).textContent.includes(width + ' x ' + height + ' px')
            );
          },
          [debug, desktopHudSelector, w, h],
          { timeout: 12000 },
        )
        .catch(async error => {
          console.error(
            await page.evaluate(
              ([d, hudSel]) => {
                const g = window[d];
                return {
                  canvas: [g.renderer.domElement.width, g.renderer.domElement.height],
                  scene: g.post.drawn,
                  hud: document.querySelector(hudSel).textContent,
                  visible: g.state.debug,
                  scale: g.renderer.getPixelRatio(),
                  viewport: [innerWidth, innerHeight],
                  image: [g.post.sceneRT.width, g.post.sceneRT.height],
                };
              },
              [debug, desktopHudSelector],
            ),
          );
          throw error;
        });
      const text = await page.locator(desktopHudSelector).textContent();
      assert.equal(text.split('\n').filter(line => /\d+ x \d+/.test(line)).length, 1);
      console.log(w + ' x ' + h + ' scene, output and HUD');
    }

    await ready();
    await picture(3840, 2160);
    for (const preset of presets) {
      await page.evaluate(([d, name]) => window[d].chooseQuality(name), [debug, preset]);
      await picture(3840, 2160);
    }

    const session = await page.context().newCDPSession(page);
    const display = (width, height, screenWidth, screenHeight, deviceScaleFactor = 2) =>
      session.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        screenWidth,
        screenHeight,
        deviceScaleFactor,
        mobile: false,
      });
    await display(1920, 960, 1920, 1080);
    await picture(3840, 1920);
    await display(2560, 1080, 2560, 1440);
    await picture(3840, 1620);
    await display(640, 400, 1920, 1080);
    await picture(1280, 800);
    await display(640, 400, 1440, 900);
    await picture(1280, 800);
    await display(640, 400, 1920, 1080);
    await picture(1280, 800);
    await display(1920, 1080, 1920, 1080, 1);
    await picture(1920, 1080);
    await page.close();

    // Checks the output is `width` x `height` (or, given a `scale` `{ output, scene }`, the device's pixels of that size fitted
    // into the phone's limit drawn at `scale.output` of each side) and the scene texture `scale.scene` of the output.
    async function checkTouchViewport(tab, width, height, scale = null) {
      const fit = scale
        ? Math.min(1, (phoneLimit.width * (scale.output ?? 1)) / width, (phoneLimit.height * (scale.output ?? 1)) / height)
        : 1;
      const outW = Math.floor(width * fit);
      const outH = Math.floor(height * fit);
      const sceneW = Math.round(outW * (scale?.scene ?? 1));
      const sceneH = Math.round(outH * (scale?.scene ?? 1));
      await tab
        .waitForFunction(
          ([d, w, h, sw, sh]) => {
            const { renderer, post } = window[d];
            const gl = renderer.getContext();
            const bounds = renderer.domElement.getBoundingClientRect();
            const near = (a, b) => Math.abs(a - b) <= 1;
            return (
              near(gl.drawingBufferWidth, w) &&
              near(gl.drawingBufferHeight, h) &&
              near(post.sceneRT.width, sw) &&
              near(post.sceneRT.height, sh) &&
              Math.abs(bounds.width - innerWidth) < 1 &&
              Math.abs(bounds.height - innerHeight) < 1
            );
          },
          [debug, outW, outH, sceneW, sceneH],
          { timeout: 12000 },
        )
        .catch(async error => {
          console.error(
            await tab.evaluate(d => {
              const { renderer, post } = window[d];
              const gl = renderer.getContext();
              const bounds = renderer.domElement.getBoundingClientRect();
              return {
                buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
                scene: [post.sceneRT.width, post.sceneRT.height],
                bounds: [bounds.width, bounds.height],
                viewport: [innerWidth, innerHeight],
                ratio: renderer.getPixelRatio(),
              };
            }, debug),
          );
          throw error;
        });
      console.log(`${outW} x ${outH} output and ${sceneW} x ${sceneH} scene filling the touch viewport`);
    }

    const phone = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    await applyStorage(phone, { quality: 'medium' });
    await enter(phone, pageUrl, { waitUntil: 'load', direct: true });
    await checkTouchViewport(phone, 2796, 1290, phoneScale); // 932 x 430 at 3x, turned
    await phone.setViewportSize({ width: 742, height: 430 });
    await checkTouchViewport(phone, 2226, 1290, phoneScale);
    await phone.setViewportSize({ width: 600, height: 300 });
    await checkTouchViewport(phone, 1800, 900, phoneScale);
    await phone.close();

    const tablet = await browser.newPage({
      viewport: { width: 1194, height: 696 },
      screen: { width: 834, height: 1194 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    });
    await applyStorage(tablet, { quality: 'medium' });
    await enter(tablet, pageUrl, { waitUntil: 'load', direct: true });
    await checkTouchViewport(tablet, 2388, 1392);
    // Simulate stale innerWidth and stale portrait CSS width during tablet rotation.
    await tablet.evaluate(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 834 });
      window.orientationLocks = [];
      screen.orientation.lock = async orientation => {
        window.orientationLocks.push(orientation);
      };
    });
    await tablet.addStyleTag({ content: `${touchNonPhoneSelector} { width: 834px; }` });
    for (const [width, height] of [
      [834, 1056],
      [1194, 696],
      [434, 578],
      [834, 1056],
    ]) {
      await tablet.setViewportSize({ width, height });
      await tablet.waitForFunction(
        ([d, hudSel, turned, w, h]) => {
          const { renderer, post, camera } = window[d];
          const fillsFrame = element => {
            const box = element.getBoundingClientRect();
            return box.x === 0 && box.y === 0 && box.width === w && box.height === h;
          };
          return (
            fillsFrame(renderer.domElement) &&
            fillsFrame(document.querySelector(hudSel)) &&
            camera.aspect === w / h &&
            renderer.domElement.width === w * 2 &&
            renderer.domElement.height === h * 2 &&
            post.sceneRT.width === w * 2 &&
            post.sceneRT.height === h * 2 &&
            !document.body.classList.contains(turned)
          );
        },
        [debug, hudSelector, turnedClass, width, height],
        { timeout: 12000 },
      );
      console.log('Tablet camera, scene, canvas and HUD fit ' + width + ' x ' + height);
    }
    await tablet.locator(closeCardSelector).click();
    await tablet.locator(fullscreenButtonSelector).click();
    await tablet.waitForFunction(() => !!document.fullscreenElement);
    assert.deepEqual(await tablet.evaluate(() => window.orientationLocks), []);
    await tablet.close();
  } finally {
    await browser.close();
  }
}

module.exports = { runViewportCheck };
