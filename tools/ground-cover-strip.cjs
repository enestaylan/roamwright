// Ground cover in motion: stills close to the ground at even steps of the wind's clock, to judge how grass and flowers sway. The clock is
// set before each still, so that two builds are seen at the same instants.
'use strict';
const path = require('node:path');

const BEGINS = 100; // seconds the wind's clock stands at for the first still
const SETTLED = 12; // frames for the temporal filter to settle on a held pose

// In the page: the camera held over the ground, looking along it, in still air or a held gust, its clock in `window.setStripClock`.
function holdStrip({ contract, x, z, hour, gust, height, begins }) {
  const app = window[contract],
    { camera, env, space, state } = app,
    ground = space.ground(x, z);
  if (!Number.isFinite(ground)) throw new Error('no ground at the place asked for');
  app.holdQuality(true);
  env.flow = false;
  env.time = env.override = env.ovTarget = env.goal = hour;
  let clock = begins;
  Object.defineProperty(state, 'elapsed', { configurable: true, get: () => clock, set: () => {} });
  Object.defineProperty(env, 'gust', { configurable: true, get: () => gust, set: () => {} });
  window.setStripClock = value => {
    clock = value;
  };
  state.mode = 'inspect';
  camera.position.set(x, ground + height, z);
  camera.lookAt(x + 6, ground + 0.2, z);
  return { land: space.id, eye: camera.position.toArray(), axis: app.windU.uWindAxis?.value.toArray() };
}

// In the page: the clock set, the picture settled, and the pose, clock and gust seen to have held. Returns the wind.
async function settleAt({ contract, clock, x, z, height, gust, frames }) {
  const app = window[contract];
  window.setStripClock(clock);
  for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame);
  const eye = app.camera.position;
  if (Math.hypot(eye.x - x, eye.z - z, eye.y - app.space.ground(x, z) - height) > 0.01) throw new Error('the camera moved');
  if (app.state.elapsed !== clock || app.env.gust !== gust) throw new Error("the wind's clock or its gust moved");
  return app.windU.uWind.value.toArray();
}

/**
 * Takes the strip: `<out>/<name>-<n>.jpg`, the camera looking along the ground, with the wind of each printed.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.name What the stills are called.
 * @param {string} options.address The place its land opens at.
 * @param {[number, number]} options.at Metres `[x, z]` of the camera.
 * @param {number} [options.hour=0.5] The time of day, 0 to 1.
 * @param {number} [options.gust=0] 1 holds a full squall.
 * @param {number} [options.stills=8]
 * @param {number} [options.every=0.1] Seconds of the wind's clock from one to the next.
 * @param {number} [options.height=0.7] Metres of the camera over the ground.
 * @returns {Promise<number[][]>} The wind at each still.
 */
async function captureCoverStrip(driver, { name, address, at: [x, z], hour = 0.5, gust = 0, stills = 8, every = 0.1, height = 0.7 }) {
  const { contract, canvasSelector } = driver,
    browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    winds = [];
  try {
    const { page } = await driver.openWorld(browser, { address });
    await page.waitForTimeout(3000);
    await page.addStyleTag({ content: `body * { visibility: hidden !important } ${canvasSelector} { visibility: visible !important }` });
    await page.evaluate(
      ([d, px, pz]) => {
        window[d].state.mode = 'play';
        window[d].placePlayer(px, pz, 0);
      },
      [contract, x, z],
    );
    await page.waitForTimeout(5000);
    console.log('set', JSON.stringify(await page.evaluate(holdStrip, { contract, x, z, hour, gust, height, begins: BEGINS })));
    await page.waitForTimeout(2500);
    for (let k = 0; k < stills; k++) {
      const wind = await page.evaluate(settleAt, { contract, clock: BEGINS + k * every, x, z, height, gust, frames: SETTLED });
      winds.push(wind);
      console.log(k, wind);
      await page.screenshot({ path: path.join(driver.OUT, `${name}-${k}.jpg`), type: 'jpeg', quality: 95 });
    }
  } finally {
    await driver.closeBrowser(browser);
  }
  return winds;
}

module.exports = { captureCoverStrip };
