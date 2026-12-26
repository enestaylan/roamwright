// The frames a visitor sees moving over a land's ground on foot, on horseback or in flight: at one point, two twelve-second
// legs out and back along x; along a path of points, one continuous leg from the first to the last (a flight across a land
// or along its edge). It gives the frames a second, those over 25, 50 and 100 ms and the longest, beside what the grass
// patch uploaded to the card meanwhile (its refills' calls and bytes). On foot or horseback the eye stands 1.7 m over the
// ground and looks a little down; in flight it keeps 90 m over the ground and looks down toward the land ahead.
// Each frame over 25 ms is accounted for, with where on the leg it fell (`atMetres`): `blockedMs` is the longest stretch in it the main thread did not answer a timer
// (work that held the frame), and `script` names the script the browser blames for a frame it held for 50 ms or more. A slow
// frame with little blocked waited for the card or the browser, not for the page.
// One run is not a finding: compare builds by turns (lane, main, lane, main), each its own reservation, and read the M5's
// load first. It prints RESULT as one line and the page's own errors, warnings and performance notes, and exits 1 only when
// it could not run.
//
//   const { runWalkRide } = require('roamwright/tools/walk-ride.cjs');
//   await runWalkRide(driver, { mode: 'fly', at: 'here', address: 'place/harbour', hour: 0.95 });
'use strict';

const LEG_MS = 12000, // one leg's length at a single point
  SETTLE_MS = 12000, // the ground streaming in round the arrival before the first leg
  SLOW_MS = 25, // a frame shown after this long is listed with its account
  SLOW_LISTED = 16; // slow frames listed a leg
// metres a second; the eye's metres over the ground and pitch; how long it stands at a leg's start first (a path may start
// far from the arrival, so a flight lets its ground stream in)
const MOVES = {
  walk: { speed: 1.4, eyeHeight: 1.7, pitch: -0.05, standMs: 1500 },
  ride: { speed: 12, eyeHeight: 1.7, pitch: -0.05, standMs: 1500 },
  fly: { speed: 50, eyeHeight: 90, pitch: -0.3, standMs: 8000 },
};

/** The legs to move along: out and back along x through a single point, or the whole path as one leg. */
function legsOf(points, speed) {
  if (points.length > 1) return [points];
  const [[x, z]] = points,
    half = (speed * LEG_MS) / 2000;
  return [
    [
      [x - half, z],
      [x + half, z],
    ],
    [
      [x + half, z],
      [x - half, z],
    ],
  ];
}

/**
 * Moves over the ground and prints `RESULT` with what each leg gave, and saves a still of its end as `<OUT>/walk-ride-<mode>-<point>.png`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {'walk' | 'ride' | 'fly'} [options.mode='walk'] A gallop is 12 m a second, a flight 50.
 * @param {string} [options.at='here'] `x,z`, or a path `x,z;x,z;...`; `here` is where the address sets the visitor down.
 * @param {string} [options.quality='high']
 * @param {string} [options.address='']
 * @param {number} [options.hour] The hour held from the arrival on (0 to 1, 0.5 noon).
 * @returns {Promise<object>} What it printed.
 */
async function runWalkRide(driver, { mode = 'walk', at = 'here', quality = 'high', address = '', hour } = {}) {
  const debug = driver.contract,
    move = MOVES[mode];
  if (!move) throw new Error(`mode '${mode}': walk, ride or fly`);
  // 'here' is where the address's arrival stands the eye, read once the land has settled
  let points = at === 'here' ? null : at.split(';').map(point => point.split(',').map(Number));
  if (points && points.some(point => point.length !== 2 || !point.every(Number.isFinite)))
    throw new Error(`'${at}': x,z, x,z;x,z;... or here`);
  const browser = await driver.chromium.launch({
    executablePath: driver.shell,
    ...driver.GPU,
  });
  const context = await browser.newContext({
    viewport: { width: 3840, height: 2160 },
    deviceScaleFactor: 1,
  });
  await driver.applyStorage(context, { quality });
  // Every partial upload of a typed array is counted against that array (weakly, so none is kept alive for it), and the
  // grass patch's are picked out by identity below.
  await context.addInitScript(() => {
    window.__uploads = new WeakMap();
    const bufferSubData = WebGL2RenderingContext.prototype.bufferSubData;
    WebGL2RenderingContext.prototype.bufferSubData = function (...args) {
      const data = args[2];
      if (ArrayBuffer.isView(data)) {
        const entry = window.__uploads.get(data) || { calls: 0, bytes: 0 };
        entry.calls++;
        entry.bytes += (args.length >= 5 ? args[4] : data.length) * data.BYTES_PER_ELEMENT;
        window.__uploads.set(data, entry);
      }
      return bufferSubData.apply(this, args);
    };
  });
  const page = await context.newPage();
  page.on('pageerror', error => console.log('PAGE ERROR', error.message.slice(0, 400)));
  page.on('console', message => message.type() === 'error' && console.log('CONSOLE', message.text().slice(0, 400)));
  await driver.enter(page, driver.routeUrl(address));
  if (hour !== undefined) {
    await page.evaluate(
      ([debug, hour]) => {
        window[debug].env.flow = false;
        window[debug].env.time = hour;
      },
      [debug, hour],
    );
  }
  await page.waitForTimeout(SETTLE_MS);
  points ??= [
    await page.evaluate(debug => {
      const { x, z } = window[debug].camera.position;
      return [x, z].map(v => Math.round(v * 10) / 10);
    }, debug),
  ];
  const legs = await page.evaluate(
    async ({ debug, paths, speed, eyeHeight, pitch, standMs, slowMs, slowListed }) => {
      const app = window[debug];
      const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
      const nextFrame = () => new Promise(requestAnimationFrame);
      // The main thread is sampled between frames: a stretch without a sample inside a frame is work that held it.
      const samples = [];
      let sampling = true;
      const sample = async () => {
        while (sampling) {
          samples.push(performance.now());
          await wait(0);
        }
      };
      sample();
      // The browser's own account of a frame the main thread held for 50 ms or more: the longest script in it.
      const held = [];
      const reported = PerformanceObserver.supportedEntryTypes.includes('long-animation-frame');
      const observer = reported
        ? new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              const script = entry.scripts.reduce((longest, one) => (!longest || one.duration > longest.duration ? one : longest), null);
              const named = script
                ? `${script.sourceFunctionName || script.invoker} of ${(script.sourceURL || '').split('/').pop()}`
                : 'no script';
              held.push({
                from: entry.startTime,
                to: entry.startTime + entry.duration,
                script: `${Math.round(script?.duration ?? 0)} ms in ${named}`,
              });
            }
          })
        : null;
      observer?.observe({ type: 'long-animation-frame' });
      // in flight the ground's colliders leave the eye where each frame puts it
      app.setFly(true);
      const legs = [];
      for (const points of paths) {
        const lengths = points.slice(1).map(([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1]));
        const length = lengths.reduce((sum, one) => sum + one, 0);
        // the eye at `along` metres down the path, facing along its segment
        const stand = along => {
          let segment = 0;
          while (segment < lengths.length - 1 && along > lengths[segment]) along -= lengths[segment++];
          const [x0, z0] = points[segment],
            [x1, z1] = points[segment + 1],
            share = Math.min(1, along / lengths[segment]);
          const x = x0 + (x1 - x0) * share,
            z = z0 + (z1 - z0) * share;
          app.placePlayer(x, z, Math.atan2(x0 - x1, z0 - z1));
          app.player.y = app.space.ground(x, z) + eyeHeight;
          app.player.pitch = pitch;
        };
        stand(0);
        await wait(standMs);
        const legMs = (length * 1000) / speed;
        const gaps = [];
        const start = await nextFrame();
        let time = start,
          last = start;
        while (time - start < legMs) {
          stand(((time - start) * speed) / 1000);
          time = await nextFrame();
          gaps.push([last, time, Math.round(((last - start) * speed) / 1000)]);
          last = time;
        }
        legs.push({
          from: points[0],
          to: points.at(-1),
          metres: Math.round(length),
          gaps,
          durationMs: time - start,
        });
      }
      sampling = false;
      observer?.disconnect();
      await wait(600); // the browser reports a long frame after it has ended
      for (const leg of legs) {
        leg.slow = [];
        for (const [from, to, atMetres] of leg.gaps) {
          const gap = to - from;
          if (gap <= slowMs) continue;
          let blocked = 0,
            previous = null;
          for (const at of samples) {
            if (at < from - 1 || at > to + 6) continue;
            if (previous !== null && at - previous > blocked) blocked = at - previous;
            previous = at;
          }
          const script = held.find(one => one.from < to && one.to > from);
          leg.slow.push({
            atMetres,
            gapMs: Math.round(gap),
            blockedMs: Math.round(blocked),
            script: script ? script.script : null,
          });
        }
        leg.slow.length = Math.min(leg.slow.length, slowListed);
      }
      return { legs, reported };
    },
    {
      debug,
      paths: legsOf(points, move.speed),
      ...move,
      slowMs: SLOW_MS,
      slowListed: SLOW_LISTED,
    },
  );
  const grass = await page.evaluate(debug => {
    const uploads = window.__uploads,
      grass = {};
    const add = (name, attribute) => {
      const entry = attribute && uploads.get(attribute.array);
      if (!entry) return;
      const sum = (grass[name] ??= { arrays: 0, calls: 0, bytes: 0 });
      sum.arrays++;
      sum.calls += entry.calls;
      sum.bytes += entry.bytes;
    };
    window[debug].scene.traverse(mesh => {
      if (!mesh.isInstancedMesh || !mesh.userData.shelf) return;
      add('matrix', mesh.instanceMatrix);
      add('colour', mesh.instanceColor);
      add('growth', mesh.geometry.getAttribute('aGrow'));
    });
    return grass;
  }, debug);
  const stem = points.at(-1).join('_') + (hour === undefined ? '' : `-h${hour}`);
  await page.locator(driver.canvasSelector).screenshot({ path: `${driver.OUT}/walk-ride-${mode}-${stem}.png` });
  const result = {
    mode,
    at,
    address,
    quality,
    hour: hour ?? null,
    longFramesReported: legs.reported,
    legs: legs.legs.map(({ from, to, metres, gaps, durationMs, slow }) => ({
      from,
      to,
      metres,
      fps: Math.round((gaps.length * 1000) / durationMs),
      // late past one refresh of 60 Hz and the timer's jitter (a 16.7 ms frame is often measured at 17)
      over16: gaps.filter(([from, to]) => to - from > 18).length,
      over25: gaps.filter(([from, to]) => to - from > 25).length,
      over50: gaps.filter(([from, to]) => to - from > 50).length,
      over100: gaps.filter(([from, to]) => to - from > 100).length,
      longestMs: Math.round(Math.max(...gaps.map(([from, to]) => to - from))),
      slow,
    })),
    grass,
  };
  console.log('RESULT', JSON.stringify(result));
  await driver.closeBrowser(browser); // prints the page's own log as it closes
  return result;
}

module.exports = { legsOf, runWalkRide };
