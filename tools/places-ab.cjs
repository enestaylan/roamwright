// What a frame costs at held places in two builds, turn by turn, the least of all rounds, and what each build's page holds in memory
// once its garbage is collected.
//
//   runPlacesAB(driver, { address, places: [[x, z, up, yaw, pitch]], base2 })
//
// A place is `[x, z, metres over the ground, yaw, pitch, metres a frame=0, rain=0]`. With metres a frame it is flown through, and its
// figure is the middle one of the frames; rain is how hard it falls there, 0 to 1.
'use strict';

const LAND_COMES = 40, // rounds of three frames for the land about a place to come
  ROUND_MS = 90, // between two of them
  RUNS = 6, // short runs at a held place, the least of which counts,
  RUN_FRAMES = 14, // frames each
  FLOWN = 150; // frames of a flight

// In the page: the visitor held at a place until its land has come, then the least frame of several short runs.
async function measurePlace([contract, [x, z, up, yaw, pitch, stride = 0, rain = 0], [width, height, ratio], hour, told]) {
  const app = window[contract],
    { env, player, space, state } = app,
    stand = (gone = 0) => {
      app.placePlayer(x - Math.sin(yaw) * gone, z - Math.cos(yaw) * gone, yaw);
      player.y = space.ground(x, z) + up;
      player.pitch = pitch;
    },
    figures = ({ ms, cpu, calls, tris }) => ({ ms, script: cpu, calls, tris, quality: state.quality });
  app.holdQuality(true);
  app.holdSize(width, height, ratio);
  app.setFly(true);
  env.flow = false;
  env.time = hour;
  env.sceneRain = rain; // a staged rain holds; one written to env.rain dries up in seconds
  env.sceneRainComes = 0;
  for (let i = 0; i < told.landComes; i++) {
    stand();
    await app.bench(3);
    await new Promise(resolve => setTimeout(resolve, told.roundMs));
  }
  if (stride) {
    const frames = [];
    for (let i = 0; i < told.flown; i++) {
      stand(i * stride);
      frames.push(await app.bench(1));
    }
    const middle = key => frames.map(frame => frame[key]).sort((a, b) => a - b)[frames.length >> 1];
    return figures({ ms: middle('ms'), cpu: middle('cpu'), calls: middle('calls'), tris: middle('tris') });
  }
  let least = null;
  for (let i = 0; i < told.runs; i++) {
    stand();
    const run = await app.bench(told.runFrames);
    if (!least || run.ms < least.ms) least = run;
  }
  return figures(least);
}

const costs = ({ ms, script, calls, tris }) => `${ms} ms (script ${script}), ${calls} calls, ${(tris / 1e6).toFixed(2)} M triangles`;

/**
 * Measures the places in both builds by turns and prints a line for each: this build, the other, and the difference; the last line is
 * the memory of each, at the last place of the last round.
 *
 * @param {object} driver Page driver from `createPageDriver`; its BASE is this build.
 * @param {object} options
 * @param {string} options.address The place both open at.
 * @param {number[][]} options.places `[x, z, up, yaw, pitch, stride, rain]` each.
 * @param {string} options.base2 The other build's address.
 * @param {string} [options.quality='high'] The preset both hold.
 * @param {[number, number, number]} [options.size=[1920, 1080, 2]] Width, height and pixels to a point.
 * @param {number} [options.rounds=2] Visits to each build.
 * @param {number} [options.hour=10/24] The time of day, 0 to 1.
 * @returns {Promise<{ place: number[], mine: object, other: object }[]>} `{ ms, script, calls, tris, quality }` of each side.
 */
async function runPlacesAB(driver, { address, places, base2, quality = 'high', size = [1920, 1080, 2], rounds = 2, hour = 10 / 24 }) {
  if (!base2) throw new Error('no second build to compare with');
  const bases = [driver.BASE, base2],
    least = bases.map(() => []),
    held = [],
    [width, height, deviceScaleFactor] = size,
    told = { landComes: LAND_COMES, roundMs: ROUND_MS, runs: RUNS, runFrames: RUN_FRAMES, flown: FLOWN };
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    for (let round = 0; round < rounds; round++)
      for (const [side, base] of bases.entries()) {
        const { context, page } = await driver.openWorld(browser, {
          address,
          base,
          viewport: { width, height },
          deviceScaleFactor,
          storage: { quality, 'quality-fit': quality, muted: '1' },
          titledMs: 180000,
        });
        for (const [i, place] of places.entries()) {
          const got = await page.evaluate(measurePlace, [driver.contract, place, size, hour, told]);
          if (!least[side][i] || got.ms < least[side][i].ms) least[side][i] = got;
        }
        const devtools = await context.newCDPSession(page);
        await devtools.send('HeapProfiler.collectGarbage');
        const heap = await devtools.send('Runtime.getHeapUsage');
        held[side] = `script ${(heap.usedSize / 1e6).toFixed(0)} MB, buffers ${((heap.backingStorageSize ?? 0) / 1e6).toFixed(0)} MB`;
        await context.close();
      }
  } finally {
    await driver.closeBrowser(browser);
  }
  const rows = places.map((place, i) => ({ place, mine: least[0][i], other: least[1][i] }));
  for (const { place, mine, other } of rows)
    console.log(`${place.join(',')} ${mine.quality}: this ${costs(mine)} | other ${costs(other)} | ${(mine.ms - other.ms).toFixed(2)} ms`);
  console.log(`memory: this ${held[0]} | other ${held[1]}`);
  return rows;
}

module.exports = { runPlacesAB };
