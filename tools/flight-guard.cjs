// Chrome compositor-trace parser and headless flight runner; the moving-flight acceptance comparator is flight-compare.cjs.
// Before a slow leg fails a smoke or guard run, its route is flown once more alone, and that retry first waits for the host
// to fall quiet: its one-minute load average under half its cores (os.loadavg, os.cpus), for at most FLIGHT_QUIET_WAIT_S
// seconds (120 unless set in the environment of the Mac that flies; 0 flies the retry at once). The host's load is named
// beside each slow leg, each retry and in the failure message, so a leg slow on a quiet host is seen to be slow for its own
// reasons.
// Trace timestamps are microseconds. Doubled presentations of one refresh — either within a few milliseconds
// (`minGapMs`, default 4 ms) or within `pairWindowMs` (default 10 ms) when the surrounding span still fits inside one
// refresh period — are counted once so Chromium's Metal compositor pairs do not trip excess-frame assertions on a true
// 60 FPS build, while jittered real refreshes (e.g. 23.5 ms + 9.8 ms = 33.3 ms across two 60 Hz slots) stay distinct.
'use strict';
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const { join } = require('node:path');
const { captureFlightSnapshots } = require('./flight-snapshots.cjs');
const { createFlightPath, executeFlight } = require('./flight-route.cjs');
const { createFlightPassTimer } = require('./flight-pass-timer.cjs');
const { beginFlightRecording } = require('./flight-recording.cjs');
const { installFlightProfile, summarizeProfile } = require('./flight-profile.cjs');
const { DIRECTIONS, FPS_FLOOR, compareFlights, describePasses } = require('./flight-compare.cjs');

const LEG_MS = 12000;
const SMOKE_LEG_MS = 5000;
const SMOKE_BUDGET_S = 300;
const QUIET_LOAD_SHARE = 0.5; // a host is quiet while its one-minute load average is under this share of its cores
const QUIET_WAIT_S = 120; // FLIGHT_QUIET_WAIT_S: the most seconds a slow route's retry waits for a quiet host
const QUIET_POLL_MS = 5000; // macOS and Linux move their load average every five seconds, so a closer poll learns nothing

/**
 * Wall-clock flight budget in seconds from `--budget=<seconds>`, defaulting to 300 s in smoke mode and unbounded otherwise.
 *
 * @param {string[]} argv CLI arguments.
 * @param {boolean} smoke Whether `--smoke` mode is active.
 * @returns {number} Budget in seconds (`Infinity` when unbounded).
 */
function budgetSeconds(argv = [], smoke = false) {
  const arg = argv.find(a => a.startsWith('--budget='));
  if (arg === undefined) return smoke ? SMOKE_BUDGET_S : Infinity;
  const secs = Number(arg.slice('--budget='.length));
  assert.ok(Number.isFinite(secs) && secs > 0, 'Give --budget a positive number of seconds');
  return secs;
}
const HELD_MS = 3000;
const HZ = 60;
const OVERLAY_ONLY = '0,0 0x0'; // root damage when the canvas is promoted directly to an overlay
const MIN_PRESENTATION_GAP_MS = 4; // presentations within a few ms of the previous refresh are always doubled
const PAIR_WINDOW_MS = 10; // wider window for doubled pairs verified to sit within one refresh slot
const PERIOD_SLACK = 1.25; // max combined span (in refresh periods) for a sub-10 ms pair to count as one refresh

/**
 * Collapses doubled compositor presentations of a single refresh (keeping the first timestamp of each refresh) after
 * verifying there are no exact duplicate timestamps (`dt === 0`). Real jittered refreshes whose combined span covers
 * two refresh slots (for example 23.5 ms followed by 9.8 ms = 33.3 ms at 60 Hz) are preserved.
 *
 * @param {number[]} sortedUs Sorted display timestamps in microseconds.
 * @param {number|object} [options={}] Minimum gap in ms, or `{ hz, minGapMs, pairWindowMs }`.
 * @returns {{ shown: number[], paired: number }}
 */
// A pass whose trace cannot be read (a presentation count no display could show, a flight window cut short, frames or trace
// data missing) measured the recording, not the page: the guard flies it again, up to three flights, before it judges anything.
const TRACE_FAULT =
  /excess presentations|incomplete flight window|missing displayed frames|duplicate display timestamps|Chrome dropped trace data|Missing or duplicate flight mark|doubled presentations/;
function traceFault(err) {
  return TRACE_FAULT.test(String(err?.message || err));
}

function collapseDoubledPresentations(sortedUs, options = {}) {
  const opts = typeof options === 'number' ? { minGapMs: options, pairWindowMs: options } : options;
  const hz = opts.hz ?? HZ;
  const periodUs = 1e6 / hz;
  const minGapUs = Math.min((opts.minGapMs ?? MIN_PRESENTATION_GAP_MS) * 1000, periodUs * 0.25);
  const pairWindowUs = Math.min(Math.max(minGapUs, (opts.pairWindowMs ?? PAIR_WINDOW_MS) * 1000), periodUs * 0.6);
  const onePeriodUs = periodUs * PERIOD_SLACK;
  const shown = [sortedUs[0]];
  let paired = 0;
  for (let i = 1; i < sortedUs.length; i++) {
    const gap = sortedUs[i] - sortedUs[i - 1];
    assert.ok(gap > 0, 'duplicate display timestamps');
    if (pairWindowUs <= 0) {
      shown.push(sortedUs[i]);
      continue;
    }
    const last = shown[shown.length - 1];
    const sinceLast = sortedUs[i] - last;
    if (sinceLast < minGapUs) {
      paired++;
      continue;
    }
    if (sinceLast < pairWindowUs) {
      const nextFitsOneRefresh = i + 1 < sortedUs.length && sortedUs[i + 1] - last <= onePeriodUs;
      const prevFitsOneRefresh = shown.length >= 2 && sortedUs[i] - shown[shown.length - 2] <= onePeriodUs;
      if (nextFitsOneRefresh || prevFitsOneRefresh) {
        paired++;
        continue;
      }
    }
    shown.push(sortedUs[i]);
  }
  return { shown, paired };
}

/**
 * Collects Chrome tracing events for a two-leg moving flight and computes presented FPS, p99 interval, and missed
 * refreshes per leg.
 *
 * @param {number|object} [widthOrOptions=3840] Native pixel width or options object.
 * @param {number} [heightArg=2160] Native pixel height when first argument is numeric.
 * @returns {{ collect: Function, legs: Function }}
 */
function flightTrace(widthOrOptions = 3840, heightArg = 2160) {
  const opts = typeof widthOrOptions === 'object' ? widthOrOptions : { width: widthOrOptions, height: heightArg };
  const width = opts.width ?? 3840,
    height = opts.height ?? 2160,
    legMs = opts.legMs ?? LEG_MS,
    hz = opts.hz ?? HZ,
    directions = opts.directions ?? DIRECTIONS,
    markPrefix = opts.markPrefix ?? 'city',
    minGapMs = opts.minGapMs ?? MIN_PRESENTATION_GAP_MS,
    pairWindowMs = opts.pairWindowMs ?? (opts.minGapMs === 0 ? 0 : PAIR_WINDOW_MS);

  const fullFrame = `0,0 ${width}x${height}`;
  const marks = new Map(),
    displays = [],
    damage = [],
    refresh = [];

  function collect({ value }) {
    const prefix = markPrefix + '.';
    for (const { name, ts, args } of value) {
      if (name.startsWith(prefix)) {
        const samples = marks.get(name) || [];
        samples.push(ts);
        marks.set(name, samples);
      } else if (name === 'Display::FrameDisplayed') displays.push(ts);
      else if (name === 'DirectRenderer::DrawFrame ProcessForOverlays') damage.push([ts, args?.root_damage_rect]);
      else if (name === 'DisplayScheduler::BeginFrame') refresh.push([ts, args?.args?.interval_us]);
    }
  }

  function mark(name) {
    const times = marks.get(name);
    assert.ok(times?.length === 1 && Number.isFinite(times[0]), 'Missing or duplicate flight mark ' + name);
    return times[0];
  }

  function legs(require60Hz, includePresentations = false, heldOffsets) {
    assert.ok(displays.every(Number.isFinite), 'Invalid display timestamp');
    let lastEnd = -Infinity;
    const windows = heldOffsets ? heldOffsets.map(offset => 'held ' + offset) : directions;
    return windows.map((direction, index) => {
      const suffix = heldOffsets ? 'held' + index : index === 0 ? 1 : -1;
      const start = mark(`${markPrefix}.start.${suffix}`),
        end = mark(`${markPrefix}.end.${suffix}`);
      const durationMs = (end - start) / 1000;
      assert.ok(start >= lastEnd && Math.abs(durationMs - (heldOffsets ? HELD_MS : legMs)) < 500, direction + ': incomplete flight window');
      lastEnd = end;
      const within = ts => ts >= start && ts < end;
      const rawShown = displays.filter(within).sort((a, b) => a - b);
      assert.ok(rawShown.length > 1, direction + ': missing displayed frames');
      let shown;
      try {
        ({ shown } = collapseDoubledPresentations(rawShown, { hz, minGapMs, pairWindowMs }));
      } catch (err) {
        assert.fail(direction + ': ' + err.message);
      }
      assert.ok(shown.length > 1, direction + ': missing displayed frames');
      const rects = damage.filter(([ts]) => within(ts));
      const native = rects.filter(([, rect]) => rect === fullFrame || rect === OVERLAY_ONLY).length;
      if (native <= Math.max(rects.length, shown.length) / 2) {
        const seen = new Map();
        for (const [, rect] of rects) seen.set(rect, (seen.get(rect) || 0) + 1);
        const most = [...seen]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([rect, n]) => `${n} x "${rect}"`);
        assert.fail(
          `${direction}: no native fullscreen flight (wanted "${fullFrame}" in most of ${rects.length} draws over ${shown.length} frames; saw ${most.join(', ')})`,
        );
      }
      if (require60Hz) {
        const ticks = refresh.filter(([ts]) => within(ts));
        assert.ok(
          ticks.length && ticks.every(([, us]) => Number.isFinite(us) && Math.abs(us - 1e6 / hz) < 100),
          direction + ': expected a 60 Hz compositor',
        );
      }
      const intervals = shown
        .slice(1)
        .map((ts, i) => (ts - shown[i]) / 1000)
        .sort((a, b) => a - b);
      assert.ok(intervals[0] > 0, direction + ': duplicate display timestamps');
      const expected = Math.round((durationMs * hz) / 1000);
      if (require60Hz) assert.ok(shown.length <= expected + 2, direction + ': excess presentations on a 60 Hz display');
      const missed = Math.max(0, expected - shown.length);
      const result = {
        direction,
        fps: (shown.length * 1000) / durationMs,
        p99: intervals[Math.ceil(intervals.length * 0.99) - 1],
        missed,
      };
      if (includePresentations) result.presentedMs = shown.map(ts => (ts - start) / 1000);
      return result;
    });
  }
  return { collect, legs };
}

// Shader patch used by `--without=sun-filter` to disable sunShadow visibility filtering while keeping shadow maps intact.
function omitSunFilter() {
  const original = WebGL2RenderingContext.prototype.shaderSource;
  window.sunFilterControl = 0;
  const definition = /\bfloat\s+sunShadow\s*\(\s*\)\s*\{/g;
  WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
    if (source.includes('sunShadow')) {
      source = source.replace(definition, declaration => {
        window.sunFilterControl++;
        return declaration + ' return 1.0;';
      });
    }
    return original.call(this, shader, source);
  };
}

/**
 * Unique route slugs named at the start of failure strings (`<route> <direction>: ...`).
 *
 * @param {string[]} failures Failure messages from `compareFlights` or `smokeFailures`.
 * @param {string[]} routes Known route slugs.
 * @returns {string[]}
 */
function failingRoutes(failures, routes) {
  return [...new Set(failures.map(failure => failure.split(' ')[0]))].filter(city => routes.includes(city));
}

/**
 * Evaluates single-build smoke flights against the FPS floor: a leg fails only when every pass of that route is under `fpsFloor`.
 *
 * @param {Record<string, object|object[]>} candidate
 * @param {object} [options]
 * @param {string[]} [options.routes] Route slugs to evaluate.
 * @param {string[]} [options.directions=['outbound']] Leg direction labels expected per pass.
 * @param {number} [options.fpsFloor=FPS_FLOOR] Minimum presented FPS.
 * @returns {string[]} Failure messages (empty when passing).
 */
function smokeFailures(candidate, { routes, directions = ['outbound'], fpsFloor = FPS_FLOOR } = {}) {
  const keys = routes || Object.keys(candidate);
  const failures = [];
  for (const route of keys) {
    const passes = [candidate[route] ?? []].flat();
    assert.ok(passes.length, 'Missing smoke flight over ' + route);
    for (const [i, direction] of directions.entries()) {
      const legs = passes.map(run => run.legs[i]);
      assert.ok(
        legs.every(leg => leg && leg.direction === direction && Number.isFinite(leg.fps)),
        `${route} ${direction}: invalid smoke metrics`,
      );
      if (legs.every(leg => leg.fps < fpsFloor)) {
        const shown = legs.map(leg => leg.fps.toFixed(1)).join(', ');
        failures.push(`${route} ${direction}: below ${fpsFloor} presented FPS (${shown})`);
      }
    }
  }
  return failures;
}

/**
 * The routes a run flies: every configured route, or with `--routes=a,b` only those of them (in the configured order), so a
 * guard over a change that can reach one city does not fly every city. A named route this run lacks (a city the reference build
 * does not have yet) is named and skipped; naming none of the routes fails the run.
 *
 * @param {string[]} routes Ordered route slugs.
 * @param {string[]} argv
 * @param {Function} [log]
 * @returns {string[]}
 */
function routesToFly(routes, argv = [], log = console.log) {
  const only = argv.find(arg => arg.startsWith('--routes='))?.slice('--routes='.length);
  if (!only) return routes;
  const named = only.split(',').filter(Boolean);
  const unknown = named.filter(route => !routes.includes(route));
  const flown = routes.filter(route => named.includes(route));
  if (!flown.length) throw new Error(`--routes names ${named.join(', ')}, none among the routes (${routes.join(', ')})`);
  if (unknown.length) log(`flights: ${unknown.join(', ')} not flown (not among this run's routes: ${routes.join(', ')})`);
  return flown;
}

/**
 * The most seconds a slow route's retry waits for the host to fall quiet: `FLIGHT_QUIET_WAIT_S` in the environment of the
 * Mac that flies, 120 s unless set; 0 flies the retry at once.
 *
 * @param {object} [env=process.env]
 * @returns {number} Seconds.
 */
function quietWaitSeconds(env = process.env) {
  const raw = env.FLIGHT_QUIET_WAIT_S;
  if (raw === undefined || raw === '') return QUIET_WAIT_S;
  const seconds = Number(raw);
  assert.ok(Number.isFinite(seconds) && seconds >= 0, 'Give FLIGHT_QUIET_WAIT_S a number of seconds, 0 or more');
  return seconds;
}

/**
 * The host's one-minute load average beside the cores it has.
 *
 * @returns {{ load: number, cores: number }}
 */
function hostLoad() {
  return { load: os.loadavg()[0], cores: os.cpus().length };
}

/**
 * Waits for the host to fall quiet, for at most `maxWaitMs`, and returns the host's load as the wait ends: `limit` is half
 * its cores, `quiet` whether the load is under it, and `waitedMs` how long the wait lasted (0 when the host was quiet at
 * once). The host is shared with other runs, which slow every build flown beside them: a retry under the load that slowed
 * the first flight fails the same way, so it waits first.
 *
 * @param {object} [options]
 * @param {number} [options.maxWaitMs=QUIET_WAIT_S * 1000] The most milliseconds to wait.
 * @param {Function} [options.read=hostLoad] Returns `{ load, cores }`.
 * @param {number} [options.pollMs=QUIET_POLL_MS] Milliseconds between two readings.
 * @param {Function} [options.sleep] Resolves once the milliseconds it is given have passed.
 * @param {Function} [options.now=Date.now]
 * @returns {Promise<{ load: number, cores: number, limit: number, quiet: boolean, waitedMs: number }>}
 */
async function waitForQuietHost({
  maxWaitMs = QUIET_WAIT_S * 1000,
  read = hostLoad,
  pollMs = QUIET_POLL_MS,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  now = Date.now,
} = {}) {
  const startedAt = now();
  let host = read(),
    waitedMs = 0;
  while (host.load >= host.cores * QUIET_LOAD_SHARE && waitedMs < maxWaitMs) {
    await sleep(Math.min(pollMs, maxWaitMs - waitedMs));
    waitedMs = now() - startedAt;
    host = read();
  }
  const limit = host.cores * QUIET_LOAD_SHARE;
  return { ...host, limit, quiet: host.load < limit, waitedMs };
}

/**
 * What a retry says before it flies: `guard: harbour waited 40 s for the host to fall under 7.5: flown once more at host
 * load 6.8 of 15 cores`, with `, and gave up` when the wait ran out on a host still loaded, and no wait at all when the
 * host was quiet at once.
 *
 * @param {string} mode `guard` or `smoke`.
 * @param {string} city Route slug.
 * @param {{ load: number, cores: number, limit: number, quiet: boolean, waitedMs: number }} host The wait's result.
 * @returns {string}
 */
function retryLine(mode, city, { load, cores, limit, quiet, waitedMs }) {
  const flight = `flown once more at host load ${load.toFixed(1)} of ${cores} cores`;
  if (!waitedMs) return `${mode}: ${city} ${flight}`;
  const wait = `waited ${Math.round(waitedMs / 1000)} s for the host to fall under ${limit.toFixed(1)}${quiet ? '' : ', and gave up'}`;
  return `${mode}: ${city} ${wait}: ${flight}`;
}

/**
 * The host's one-minute load after each flight over the named routes, for the line beside a slow leg and for a failure: with
 * flights of two builds (a guard) `host load after each flight: harbour lane 17.9, 44.0 / main 2.1, 2.3 of 15 cores`, with
 * one build `host load after each flight: harbour 17.9, 44.0 of 15 cores`.
 *
 * @param {string[]} cities Route slugs.
 * @param {object} flights `{ candidate, reference }`: each build's flights per route, each with the host's load as it ended.
 * @returns {string}
 */
function describeFlightLoads(cities, { candidate, reference = {} }) {
  const loads = runs => runs.map(run => run.host.load.toFixed(1)).join(', ');
  const each = cities.map(city => {
    const lane = loads(candidate[city]);
    return `${city} ${reference[city] ? `lane ${lane} / main ${loads(reference[city])}` : lane}`;
  });
  const [first] = candidate[cities[0]];
  return `host load after each flight: ${each.join('; ')} of ${first.host.cores} cores`;
}

/**
 * Runs moving flights across configured routes, optionally comparing against a baseline URL (`--guard`) or
 * profiling pass workloads (`--profile`, `--without=...`). `--trace` also saves the native Chrome trace and page log.
 * `--passes=<n>` flies each route n times on each build against a baseline, each pass on a fresh page and the builds' order
 * reversed every pass (main, lane, lane, main over the first city, lane, main, main, lane over the second, and so on), and the
 * guard judges a leg on every pass (compareFlights); with several passes, a city with a failing leg is flown once more on both
 * builds before the guard judges it again. A route with a slow leg is flown once more alone after a bounded wait for the
 * host to fall quiet (waitForQuietHost, `FLIGHT_QUIET_WAIT_S`), in a guard and in a smoke run alike, and the host's load is
 * named beside the slow leg, beside the retry and in a failure. `--missed-slack=<n>` and `--p99-slack-ms=<ms>` give
 * compareFlights its fixed allowances for a noisy machine. `--routes=a,b` flies only those routes (routesToFly).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.routes Ordered route slugs.
 * @param {Record<string, [number, number]>} options.centres Surveyed route midpoints `[x, z]`; a route without one is flown
 *   over the visitor's arrival.
 * @param {Record<string, string>} [options.cardNames] Optional expected arrival card title per route.
 * @param {string} [options.routePrefix='location/']
 * @param {Function} [options.classifyLayer] Page-side eye draw classifier for frozen pass costs.
 * @param {number[]} [options.heldOffsets] Metres from the route centre for stationary return-facing controls.
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.base2='']
 * @param {RegExp|null} [options.gpuPattern=null]
 * @param {string} [options.gpuLabel='expected GPU']
 * @param {string} [options.sharedFloor=''] Where a leg under the floor on both builds only warns (compareFlights).
 * @param {Function} [options.sleep] Resolves once the milliseconds it is given have passed (a slow route's retry's wait).
 * @param {Function} [options.now=Date.now] Milliseconds; times the wait and the smoke budget.
 */
async function runCityFlights(
  driver,
  {
    routes,
    centres,
    cardNames = {},
    routePrefix = 'location/',
    argv = [],
    base2 = '',
    gpuPattern = null,
    gpuLabel = 'expected GPU',
    sharedFloor = '',
    altitude = 65,
    pitch = -0.35,
    halfSpan = 420,
    heldOffsets = [halfSpan / 2, 0, -halfSpan / 2],
    classifyLayer = () => (object, material) => material.name || material.type,
    speedMs = 0.07,
    hour = 8 / 24,
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
    now = Date.now,
  },
) {
  routes = routesToFly(routes, argv);
  const quietWaitMs = quietWaitSeconds() * 1000;
  const fullChrome = argv.includes('--chrome');
  const guard = argv.includes('--guard');
  const smoke = argv.includes('--smoke');
  const legArg = argv.find(arg => arg.startsWith('--leg-ms='));
  const legMs = legArg ? Number(legArg.slice('--leg-ms='.length)) : smoke ? SMOKE_LEG_MS : LEG_MS;
  assert.ok(Number.isFinite(legMs) && legMs >= 1000, 'Give --leg-ms at least 1000 ms');
  const activeDirections = smoke ? ['outbound'] : DIRECTIONS;
  const routeDirs = smoke ? [1] : [1, -1];
  const settleMs = smoke ? 1500 : 3500;
  const viewport = argv.includes('--3456x2234') ? { width: 1728, height: 1117 } : { width: 1920, height: 1080 };
  const resolution = [viewport.width * 2, viewport.height * 2];
  const record = argv.includes('--trace');
  const passTimes = argv.includes('--pass-times');
  const heldViews = passTimes || argv.includes('--held');
  const profile = heldViews || record || argv.includes('--profile');
  assert.ok(!profile || !guard, 'Run profiling separately from the acceptance guard');

  const baseline = argv.find(arg => !arg.startsWith('--')) || base2;
  const passArg = argv.find(arg => arg.startsWith('--passes='));
  const passCount = passArg ? Number(passArg.slice('--passes='.length)) : 1;
  assert.ok(Number.isSafeInteger(passCount) && passCount >= 1, 'Give --passes a whole number of passes, 1 or more');
  assert.ok(passCount === 1 || (baseline && !profile), 'Several passes are flown only to compare two builds');
  const slackArg = name => {
    const arg = argv.find(each => each.startsWith(`--${name}=`));
    return arg === undefined ? undefined : Number(arg.slice(`--${name}=`.length));
  };
  const slacks = { missedSlack: slackArg('missed-slack'), p99SlackMs: slackArg('p99-slack-ms') };
  const keepCard = argv.includes('--arrival-card');
  const snapshotRoute = argv.find(arg => arg.startsWith('--snapshots='))?.slice('--snapshots='.length);
  if (snapshotRoute !== undefined)
    assert.ok(
      routes.includes(snapshotRoute) && !guard && !baseline && !profile && !keepCard,
      'Choose one known snapshot route on a single build with the arrival card closed',
    );
  const without = argv.find(arg => arg.startsWith('--without='))?.slice('--without='.length);
  if (without !== undefined) {
    assert.ok(
      profile && !keepCard && !baseline && ['shadows', 'sun-filter', 'mirror'].includes(without),
      'Pass comparison requires --profile, one build and a valid pass',
    );
  }
  if (profile) assert.ok(!keepCard, 'The profiling route requires the arrival card closed');
  if (guard) {
    assert.ok(fullChrome && !keepCard && baseline, 'The guard requires Chrome for Testing, free flight and a reference build URL');
    assert.notEqual(new URL(baseline).href, new URL(driver.BASE).href, 'Reference and candidate URLs must differ');
  }

  async function measure(browser, base, city, withoutPass) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
    try {
      await driver.applyStorage(page, { quality: 'high' });
      if (withoutPass === 'sun-filter') await page.addInitScript(omitSunFilter);
      const url = new URL(base);
      url.searchParams.set('r', routePrefix + city);
      url.searchParams.set('mute', '');
      await driver.enter(page, url.href, { waitUntil: 'load', direct: true });
      if (guard || profile || snapshotRoute) {
        await page.locator('#card').waitFor({ state: 'visible' });
        if (cardNames[city]) assert.equal(await page.locator('#card-name').textContent(), cardNames[city]);
      }
      if (!keepCard) await page.locator('#card-x').click();
      const session = await page.context().newCDPSession(page);
      if (fullChrome) {
        const { windowId } = await session.send('Browser.getWindowForTarget');
        await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
      }
      await page.waitForTimeout(smoke ? 1200 : 2500);
      if (withoutPass === 'sun-filter') assert.ok(await page.evaluate(() => window.sunFilterControl > 0), 'No sun shadow shader was found');
      // a route with no surveyed centre is flown over where the visitor arrives (a city a world adds is guarded without one),
      // to the whole metre so both builds fly the same route
      const centre =
        centres[city] ?? (await page.evaluate(d => [Math.round(window[d].player.x), Math.round(window[d].player.z)], driver.contract));
      const route = { debugName: driver.contract, centre, halfSpan, speedMs };
      const path = await page.evaluateHandle(createFlightPath, {
        ...route,
        altitude,
        pitch,
        hour,
        viewport,
        fixedRoute: Boolean(guard || smoke || profile || snapshotRoute),
      });
      if (snapshotRoute) {
        const captures = await captureFlightSnapshots(page, { ...route, path }, heldOffsets, classifyLayer);
        mkdirSync(driver.OUT, { recursive: true });
        for (const capture of captures) {
          for (const sample of [capture.moving, capture.held]) {
            assert.deepEqual(sample.drawn, resolution);
            assert.equal(sample.quality, 'high');
          }
          const file = join(driver.OUT, `flight-${city}-snapshot-${capture.offset}.json`);
          writeFileSync(file, JSON.stringify(capture));
          console.log(city, 'offset', capture.offset, 'moving and settled draw lists saved to', file);
        }
        assert.equal(await page.evaluate(d => window[d].log('error').length, driver.contract), 0, city + ': page logged an error');
        return;
      }
      const passTimer = passTimes ? await page.evaluateHandle(createFlightPassTimer, driver.contract) : null;
      if (profile) await page.evaluate(installFlightProfile, driver.contract);
      const trace = flightTrace({ width: resolution[0], height: resolution[1], legMs, directions: activeDirections });
      const build = base === driver.BASE ? 'candidate' : 'reference';
      const pass = withoutPass || 'all';
      const stem = join(driver.OUT, `flight-${city}-${build}-${pass}`);
      let finishRecording;
      if (record) {
        mkdirSync(driver.OUT, { recursive: true });
        finishRecording = await beginFlightRecording(session, stem + '.trace.json.gz', trace.collect);
      } else {
        session.on('Tracing.dataCollected', trace.collect);
        await session.send('Tracing.start', { categories: 'viz,benchmark,blink.user_timing', transferMode: 'ReportEvents' });
      }
      const { profiles, ...settings } = await page.evaluate(executeFlight, {
        ...route,
        path,
        fixedRoute: guard || smoke || profile,
        legMs,
        directions: routeDirs,
        settleMs,
        without: withoutPass,
        passTimer,
        heldOffsets: heldViews ? heldOffsets : [],
        heldMs: HELD_MS,
      });
      if (finishRecording) await finishRecording();
      else {
        const complete = new Promise(resolve => session.once('Tracing.tracingComplete', resolve));
        await session.send('Tracing.end');
        const { dataLossOccurred } = await complete;
        assert.ok(!dataLossOccurred, 'Chrome dropped trace data');
      }
      assert.equal(settings.quality, 'high');
      assert.deepEqual(settings.resolution, resolution);
      const legs = trace.legs(guard || smoke || (profile && fullChrome), profile);
      if (heldViews) {
        const heldLegs = trace.legs(fullChrome, true, heldOffsets);
        for (const [i, held] of settings.held.entries()) {
          held.presentation = heldLegs[i];
          console.log(city, 'held', held.offset, held.presentation.fps.toFixed(1), 'presented FPS');
          if (passTimes) {
            const whole = held.frames
              .filter(f => f.part === 'whole' && Number.isFinite(f.ms))
              .map(f => f.ms)
              .sort((a, b) => a - b);
            assert.ok(whole.length, 'No valid whole-render GPU queries at held offset ' + held.offset);
            const median = whole[Math.floor(whole.length / 2)],
              interval = 1000 / held.presentation.fps;
            console.log('  whole-render query', median.toFixed(2), 'ms median, displayed interval', interval.toFixed(2), 'ms mean');
          }
        }
      }
      console.log(
        `${city} ${url.origin + url.pathname} ${keepCard ? 'arrival card open' : 'free flight'}, ${withoutPass ? 'without ' + withoutPass : 'all passes'}, ${settings.quality} at ${settings.resolution.join(' x ')}`,
      );
      for (const { direction, fps, p99, missed } of legs) {
        console.log(`${city} ${direction}: ${fps.toFixed(1)} presented FPS, ${p99.toFixed(1)} ms p99, ${missed} missed 60 Hz refreshes`);
      }
      if (profile) {
        mkdirSync(driver.OUT, { recursive: true });
        const file = stem + '.json';
        if (record) settings.log = await page.evaluate(d => window[d].log(), driver.contract);
        writeFileSync(file, JSON.stringify({ city, build, pass, ...settings, legs: legs.map((leg, i) => ({ ...leg, ...profiles[i] })) }));
        for (const [i, sample] of profiles.entries()) {
          const summary = summarizeProfile(sample, legs[i].presentedMs);
          console.log('profile', city, legs[i].direction, pass, JSON.stringify(summary));
          if (withoutPass === 'shadows')
            assert.ok(
              sample.frames.every(f => f.shadowTris === 0),
              'Shadow control still drew shadows',
            );
          if (withoutPass === 'sun-filter')
            assert.ok(
              sample.frames.some(f => f.shadowTris > 0),
              'Sun filter control must still draw shadows',
            );
          if (withoutPass === 'mirror') assert.equal(summary.reflectionFrames, 0, 'Mirror control still drew reflections');
        }
      }
      if (smoke && base === driver.BASE) {
        mkdirSync(driver.OUT, { recursive: true });
        const still = join(driver.OUT, `smoke-${city}.jpg`);
        await page.screenshot({ path: still, type: 'jpeg', quality: 82 });
        console.log(`smoke: saved ${still}`);
      }
      if (guard || smoke || profile) {
        assert.equal(await page.evaluate(d => window[d].log('error').length, driver.contract), 0, city + ': page logged an error');
      }
      return { ...settings, legs, host: hostLoad() };
    } finally {
      await driver.printLog(page);
      await page.close();
    }
  }

  const launchArgs = [...driver.GPU.args, '--force-device-scale-factor=2', `--window-size=${viewport.width},${viewport.height}`];
  if (fullChrome) launchArgs.push(`--screen-info={${resolution.join('x')} devicePixelRatio=2}`);
  const browser = await driver.chromium.launch({
    ...driver.GPU,
    executablePath: fullChrome ? driver.chromium.executablePath() : driver.shell,
    headless: true,
    args: launchArgs,
  });
  try {
    if (fullChrome) console.log('Flight browser', browser.version(), driver.chromium.executablePath());
    const candidate = {},
      reference = {};
    // one pass of a city on each build, the build that flies first alternating by city and then by pass, so neither build always
    // flies first or last on a machine whose load drifts (a city's first flight is its coldest: its programs and files new)
    const flyPass = async (city, pass, of) => {
      const referenceFirst = passCount > 1 ? routes.indexOf(city) % 2 === 0 : city === routes[0];
      const builds = baseline ? (referenceFirst ? [baseline, driver.BASE] : [driver.BASE, baseline]) : [driver.BASE];
      for (const base of pass % 2 ? builds : [...builds].reverse()) {
        const build = base === driver.BASE ? 'candidate' : 'reference';
        if (guard) console.log(`guard: ${build} ${city}${of > 1 ? ` pass ${pass} of ${of}` : ''} ${base}`);
        // a trace no display could have shown is flown again, up to three flights in all, before the guard gives up on it
        let result;
        for (let flight = 1; ; flight++) {
          try {
            result = await measure(browser, base, city);
            break;
          } catch (err) {
            if (!(guard || smoke) || !traceFault(err) || flight >= 3) throw err;
            console.log(`guard: ${build} ${city}: its trace could not be read (${err.message}); flown once more`);
          }
        }
        ((base === driver.BASE ? candidate : reference)[city] ??= []).push(result);
      }
    };
    // A slow route is flown once more alone after a bounded wait for the host to fall quiet: the host is shared with other
    // runs, and a retry under the load that slowed the first flight fails the same way.
    const retryAlone = async (mode, city) => {
      const host = await waitForQuietHost({ maxWaitMs: quietWaitMs, sleep, now });
      console.log(retryLine(mode, city, host));
      await flyPass(city, passCount + 1, passCount + 1);
    };
    const flightLoads = cities => describeFlightLoads(cities, { candidate, reference });
    // the failures, then the host's load after every flight over each route that failed
    const failureMessage = (mode, failures, flown) =>
      [...failures, ...failingRoutes(failures, flown).map(city => `${mode}: ${flightLoads([city])}`)].join('\n');
    const startedAt = now();
    const budgetMs = budgetSeconds(argv, smoke) * 1000;
    const flown = [];
    for (const city of snapshotRoute ? [snapshotRoute] : routes) {
      if (smoke && flown.length > 0 && now() - startedAt >= budgetMs) {
        console.log(`smoke: reached ${Math.round(budgetMs / 1000)} s budget after ${flown.join(', ')}; stopping`);
        break;
      }
      if (without) {
        const trials = city === routes[0] ? [null, without] : [without, null];
        const results = [];
        for (const pass of trials) results.push(await measure(browser, driver.BASE, city, pass));
        assert.deepEqual(results[0].centre, results[1].centre, city + ': different flight routes');
        continue;
      }
      for (let pass = 1; pass <= passCount; pass++) await flyPass(city, pass, passCount);
      flown.push(city);
    }
    if (guard) {
      const warnings = [];
      const judge = () =>
        compareFlights(reference, candidate, {
          routes,
          directions: activeDirections,
          gpuPattern,
          gpuLabel,
          sharedFloor,
          ...slacks,
          warnings,
        });
      let failures = judge();
      // Any slow leg (even on a single-pass run) is flown once more alone before it fails, so transient load never fails a lane.
      const again = failingRoutes(failures, routes);
      if (again.length) {
        console.log(`guard: ${again.join(', ')} failed a leg: each flown once more alone before the guard judges (${flightLoads(again)})`);
        for (const city of again) await retryAlone('guard', city);
        warnings.length = 0;
        failures = judge();
      }
      // every pass's figures, leg by leg, once compareFlights has found every leg whole
      for (const city of routes)
        for (const [i, direction] of activeDirections.entries()) {
          const legs = runs => runs[city].map(run => run.legs[i]);
          const figures = ['fps', 'p99', 'missed'].map(key => describePasses(key, legs(reference), legs(candidate)));
          console.log(`guard: ${city} ${direction}: FPS ${figures[0]}; p99 ms ${figures[1]}; missed ${figures[2]}`);
        }
      for (const warning of warnings) console.log('guard: warning:', warning);
      if (failures.length) throw new Error(failureMessage('guard', failures, routes));
      console.log(`guard: all ${routes.length * activeDirections.length} flight legs passed`);
    } else if (smoke) {
      let failures = smokeFailures(candidate, { routes: flown, directions: activeDirections, fpsFloor: FPS_FLOOR });
      const again = failingRoutes(failures, flown);
      if (again.length) {
        console.log(`smoke: ${again.join(', ')} slow on try 1: each flown once more alone before failing (${flightLoads(again)})`);
        for (const city of again) {
          if (now() - startedAt >= budgetMs) {
            console.log(`smoke: reached ${Math.round(budgetMs / 1000)} s budget before retrying ${city}`);
            break;
          }
          await retryAlone('smoke', city);
        }
        failures = smokeFailures(candidate, { routes: flown, directions: activeDirections, fpsFloor: FPS_FLOOR });
      }
      if (failures.length) throw new Error(failureMessage('smoke', failures, flown));
      console.log(`smoke: flown=${flown.join(',')}`);
      console.log(`smoke: all ${flown.length * activeDirections.length} short flight leg(s) passed`);
    }
  } finally {
    await browser.close();
  }
}

module.exports = {
  DIRECTIONS,
  FPS_FLOOR,
  HZ,
  LEG_MS,
  MIN_PRESENTATION_GAP_MS,
  QUIET_WAIT_S,
  SMOKE_BUDGET_S,
  SMOKE_LEG_MS,
  budgetSeconds,
  collapseDoubledPresentations,
  compareFlights,
  describeFlightLoads,
  failingRoutes,
  flightTrace,
  hostLoad,
  quietWaitSeconds,
  retryLine,
  routesToFly,
  runCityFlights,
  smokeFailures,
  traceFault,
  waitForQuietHost,
};
