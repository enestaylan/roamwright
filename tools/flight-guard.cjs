// Chrome compositor-trace parser and headless flight runner; the moving-flight acceptance comparator is flight-compare.cjs.
// Before a slow leg fails a smoke or guard run, its route is flown once more alone, after a short wait for the host to fall
// quiet (flight-host.cjs). How busy the host was is named beside each slow leg, each retry and in the failure message, so a leg
// slow on a quiet host is seen to be slow for its own reasons.
// Trace timestamps are microseconds. Doubled presentations of one refresh — either within a few milliseconds
// (`minGapMs`, default 4 ms) or within `pairWindowMs` (default 10 ms) when the surrounding span still fits inside one
// refresh period — are counted once so Chromium's Metal compositor pairs do not trip excess-frame assertions on a true
// 60 FPS build, while jittered real refreshes (e.g. 23.5 ms + 9.8 ms = 33.3 ms across two 60 Hz slots) stay distinct.
'use strict';
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { captureFlightSnapshots } = require('./flight-snapshots.cjs');
const { eyeFamily } = require('./frame-layers.cjs');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');
const { createFlightPath, executeFlight } = require('./flight-route.cjs');
const { createFlightPassTimer } = require('./flight-pass-timer.cjs');
const { beginFlightRecording } = require('./flight-recording.cjs');
const { installFlightProfile, summarizeProfile } = require('./flight-profile.cjs');
const { keptFlights } = require('./flights-kept.cjs');
const { hush } = require('./hush.cjs');
const {
  cardMeter,
  cardWords,
  cpuMeter,
  describeFlightHosts,
  ownMeter,
  quietWait,
  quietWaitSeconds,
  retryLine,
} = require('./flight-host.cjs');
const { DIRECTIONS, FPS_FLOOR, compareFlights, describeLeg, describePasses } = require('./flight-compare.cjs');

const LEG_MS = 12000;
const SMOKE_LEG_MS = 5000;
const SMOKE_BUDGET_S = 200;

/**
 * In the page: while it waits for its flight beside another's it shows no frame, for the trace counts what every page shows: it
 * is asked for none, and no animation of its document runs. `false` lets it go on as it was.
 */
function parkFrames(park) {
  if (park === Boolean(window.parkedFrames)) return;
  if (park) {
    const asked = [];
    const still = document.head.appendChild(document.createElement('style'));
    still.textContent = '*, *::before, *::after { animation-play-state: paused !important }';
    window.parkedFrames = { asked, still, request: window.requestAnimationFrame };
    window.requestAnimationFrame = callback => asked.push(callback);
    return;
  }
  const { asked, still, request } = window.parkedFrames;
  still.remove();
  window.requestAnimationFrame = request;
  delete window.parkedFrames;
  for (const callback of asked) window.requestAnimationFrame(callback);
}

/**
 * Wall-clock flight budget in seconds from `--budget=<seconds>`, defaulting to 200 s in smoke mode and unbounded otherwise.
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
const FAILING_PAIRS = 3; // the pairs of flights a slow route has before it fails
const HELD_MS = 3000;
const HUSH_QUIET_MS = 6000; // the most a flight waits, the runners' other work held, for the rest of the host to fall quiet
const HUSH_POLL_MS = 500;
const UNEVEN_CORES = 2; // a pair is uneven when other programs kept this many cores more busy beside one of its flights than beside the other
const EVEN_TRIES = 2; // the most uneven pairs of a city flown again
const HZ = 60;
const OVERLAY_ONLY = '0,0 0x0'; // root damage when the canvas is promoted directly to an overlay
const MIN_PRESENTATION_GAP_MS = 4; // presentations within a few ms of the previous refresh are always doubled
const PAIR_WINDOW_MS = 10; // wider window for doubled pairs verified to sit within one refresh slot
const PARKED = 2; // the pages a smoke run loads side by side: most of a load is one thread's work
const BREATH_MS = 3000; // between two holds the runners' other work goes on this long: a page it loads has 30 s to answer
const LOAD_HOLD_S = 12; // the most the lanes' work is held while pages load
const PERIOD_SLACK = 1.25; // max combined span (in refresh periods) for a sub-10 ms pair to count as one refresh

/**
 * Collapses doubled compositor presentations of a single refresh (keeping the first timestamp of each refresh) after
 * verifying there are no exact duplicate timestamps (`dt === 0`). Real jittered refreshes whose combined span covers
 * two refresh slots (for example 23.5 ms followed by 9.8 ms = 33.3 ms at 60 Hz) are preserved.
 *
 * @param {number[]} sortedUs Sorted display timestamps in microseconds.
 * @param {{ hz?: number, minGapMs?: number, pairWindowMs?: number }} [options]
 * @returns {{ shown: number[], paired: number }}
 */
// A pass whose trace cannot be read (a presentation count no display could show, a flight window cut short, frames or trace
// data missing) measured the recording, not the page: the guard flies it again, up to three flights, before it judges anything.
const TRACE_FAULT =
  /excess presentations|incomplete flight window|missing displayed frames|duplicate display timestamps|Chrome dropped trace data|Missing or duplicate flight mark|doubled presentations/;
function traceFault(err) {
  return TRACE_FAULT.test(String(err?.message || err));
}

function collapseDoubledPresentations(sortedUs, opts = {}) {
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
 * @param {object} [opts]
 * @param {number} [opts.width=3840] Native pixel width.
 * @param {number} [opts.height=2160] Native pixel height.
 * @returns {{ collect: Function, legs: Function }}
 */
function flightTrace(opts = {}) {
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
 * Runs moving flights across configured routes, optionally comparing against a baseline URL (`--guard`) or
 * profiling pass workloads (`--profile`, `--without=...`). `--trace` also saves the native Chrome trace and page log.
 * `--passes=<n>` flies each route n times on each build against a baseline, each pass on a fresh page and the builds' order
 * reversed every pass (main, lane, lane, main over the first city, lane, main, main, lane over the second, and so on), and the
 * guard judges a leg on every pass (compareFlights); with several passes, a city with a failing leg is flown once more on both
 * builds before the guard judges it again. A route with a slow leg is flown once more alone after a bounded wait for the
 * host to fall quiet (quietWait, `FLIGHT_QUIET_WAIT_S`; in a hush every flight waits for it, HUSH_QUIET_MS at most), in a guard and in a smoke run alike, and how busy the host was is
 * named beside the slow leg, beside the retry and in a failure. `--missed-slack=<n>` and `--p99-slack-ms=<ms>` give
 * compareFlights its fixed allowances for a noisy machine. A smoke run with a baseline URL flies each route on this build, then
 * the slow ones on the reference, at once, and those where this build came out behind once more on both (this, reference,
 * reference, this), and judges them as a guard does, every flight counted. The city in doubt has its second pair first; one that
 * would end after `--budget` is left out. A route that would fail is flown on, whatever the time, until it passes or has failed on
 * three pairs (FAILING_PAIRS). `--routes=a,b` flies only those routes (routesToFly).
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.routes Ordered route slugs.
 * @param {Record<string, [number, number]>} options.centres Surveyed route midpoints `[x, z]`; a route without one is flown
 *   over the visitor's arrival.
 * @param {Record<string, string>} [options.cardNames] Optional expected arrival card title per route.
 * @param {string} [options.routePrefix='location/']
 * @param {Function|string} [options.classifyLayer] Page-side eye draw classifier for frozen pass costs, or its text (frame-layers.cjs).
 * @param {number[]} [options.heldOffsets] Metres from the route centre for stationary return-facing controls.
 * @param {string[]} [options.argv=[]]
 * @param {string} [options.base2='']
 * @param {Function|null} [options.referenceRoutes] Resolves to the routes the reference build has, asked for in a smoke run
 *   once one was slow; without it the reference has them all.
 * @param {RegExp|null} [options.gpuPattern=null]
 * @param {string} [options.gpuLabel='expected GPU']
 * @param {string} [options.sharedFloor=''] Where a leg under the floor on both builds only warns (compareFlights).
 * @param {Function} [options.sleep] Resolves once the milliseconds it is given have passed (a slow route's retry's wait).
 * @param {Function} [options.now=Date.now] Milliseconds; times the wait and the smoke budget.
 * @param {Function} [options.meter=cpuMeter] Starts to measure the host's busy cores.
 * @param {Function} [options.own=ownMeter] Starts to measure the cores this run's own browser keeps busy.
 * @param {Function} [options.card=cardMeter] Starts to measure how fast its graphics card runs.
 * @param {Function|null} [options.holdOthers] Holds the host's other runs while a leg is measured (hush.cjs): in a smoke run
 *   whose environment names the runners' work folder in `ROAMWRIGHT_HUSH`.
 * @param {string} [options.keepIn] Where the flights of a smoke run beside a reference are kept until its verdict, for the next run if
 *   this one is stopped (flights-kept.cjs): in that work folder. `''` keeps none.
 * @param {(url: string) => Promise<string>} [options.pageOf] What names a build's page there.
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
    referenceRoutes = null,
    gpuPattern = null,
    gpuLabel = 'expected GPU',
    sharedFloor = '',
    altitude = 65,
    pitch = -0.35,
    halfSpan = 420,
    heldOffsets = [halfSpan / 2, 0, -halfSpan / 2],
    classifyLayer = eyeFamily,
    speedMs = 0.07,
    hour = 8 / 24,
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
    now = Date.now,
    meter = cpuMeter,
    own = ownMeter,
    card = cardMeter,
    holdOthers = process.env.ROAMWRIGHT_HUSH && argv.includes('--smoke') ? () => hush(process.env.ROAMWRIGHT_HUSH) : null,
    holdLanes = holdOthers && process.env.ROAMWRIGHT_HUSH
      ? () => hush(process.env.ROAMWRIGHT_HUSH, { gates: true, mostS: LOAD_HOLD_S })
      : null,
    keepIn = process.env.ROAMWRIGHT_HUSH ? join(process.env.ROAMWRIGHT_HUSH, 'flights') : '',
    pageOf,
  },
) {
  routes = routesToFly(routes, argv);
  const hostQuiet = quietWait({ maxWaitMs: quietWaitSeconds() * 1000, meter, sleep, now });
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

  const spent = { flights: 0, pagesMs: 0, flyingMs: 0 }; // what the short flights' time went to
  /** A page of that build at that city, up and ready to fly. */
  async function raise(browser, base, city, withoutPass) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
    try {
      await driver.applyStorage(page, { quality: 'high' });
      if (withoutPass === 'sun-filter') await page.addInitScript(omitSunFilter);
      const url = new URL(base);
      url.searchParams.set('r', routePrefix + city);
      url.searchParams.set('mute', '');
      await driver.enter(page, url.href, { waitUntil: 'load', direct: true });
      return { page, url };
    } catch (err) {
      await driver.printLog(page).catch(() => {});
      await page.close().catch(() => {});
      throw err;
    }
  }
  let heldAt = -Infinity; // when the others were last let go on
  /** Flies it. `ends`: the pages closed after, while the others are still held; with none, its own stands still from then on. */
  async function measure({ page, url }, base, city, { withoutPass, ends = [page] } = {}) {
    let letGo;
    try {
      spent.flights++;
      if (guard || profile || snapshotRoute) {
        await page.locator(INFO_CARD_PARTS.card).waitFor({ state: 'visible' });
        if (cardNames[city]) assert.equal(await page.locator(INFO_CARD_PARTS.name).textContent(), cardNames[city]);
      }
      if (!keepCard) await page.locator(INFO_CARD_PARTS.close).click();
      const session = await page.context().newCDPSession(page);
      if (fullChrome) {
        const { windowId } = await session.send('Browser.getWindowForTarget');
        await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
      }
      await page.waitForTimeout(Math.max(smoke ? 1200 : 2500, holdOthers ? heldAt + BREATH_MS - now() : 0));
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
      letGo = holdOthers ? await holdOthers() : null;
      if (letGo) {
        // what is left is not the runners': it is given a moment to end, so no route is flown beside it for nothing
        const { busy, limit, quiet, waitedMs } = await quietWait({ maxWaitMs: HUSH_QUIET_MS, pollMs: HUSH_POLL_MS, meter, sleep, now })();
        if (!quiet || waitedMs > 2 * HUSH_POLL_MS)
          console.log(`${city}: ${busy.toFixed(1)} busy cores ${(waitedMs / 1000).toFixed(1)} s into the hold (quiet: under ${limit})`);
      }
      const busyCores = meter(),
        ownCores = own(),
        cardClock = card();
      const flight = page.evaluate(executeFlight, {
        ...route,
        path,
        shownCard: INFO_CARD_PARTS.shown,
        fixedRoute: guard || smoke || profile,
        legMs,
        directions: routeDirs,
        settleMs,
        without: withoutPass,
        passTimer,
        heldOffsets: heldViews ? heldOffsets : [],
        heldMs: HELD_MS,
      });
      let clocks;
      const began = now();
      const { profiles, ...settings } = await flight.finally(() => {
        spent.flyingMs += now() - began;
        clocks = cardClock(); // after a failed flight too: its reader waits for this, and the whole run with it
      });
      const host = { ...busyCores(), ...ownCores(), card: await clocks };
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
      const clock = host.card?.mhz ? `, GPU at ${cardWords(host.card.mhz, host.card)}` : '';
      if (host.beside) console.log(`${city}: ${host.own.toFixed(1)} busy cores of its own; beside it ${host.beside}`);
      for (const { direction, fps, p99, missed } of legs) {
        console.log(
          `${city} ${direction}: ${fps.toFixed(1)} presented FPS, ${p99.toFixed(1)} ms p99, ${missed} missed 60 Hz refreshes${clock}`,
        );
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
      return { ...settings, legs, host };
    } finally {
      // the others are held until the page is closed: beside them all as they go on, its trace, its still or its end took 20 s each
      try {
        await driver.printLog(page);
        if (!ends.length) await page.evaluate(parkFrames, true).catch(() => {});
        for (const each of ends) await each.close();
      } finally {
        if (letGo) {
          const { processes, seconds } = letGo();
          heldAt = now();
          console.log(`${city}: ${processes} processes of other runs held for ${seconds.toFixed(1)} s while it flew`);
        }
      }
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
    const kept = smoke && baseline && keepIn ? await keptFlights(keepIn, [driver.BASE, baseline], `${legMs}`, pageOf) : null;
    const { candidate, reference } = kept ?? { candidate: {}, reference: {} };
    const upOne = async (base, city, withoutPass) => {
      const asked = now();
      const up = await raise(browser, base, city, withoutPass);
      spent.pagesMs += now() - asked;
      return up;
    };
    // one flight; a trace no display could have shown is flown again, up to three in all, before the run gives up on it
    const flyOne = async (base, city, up = null, ends = []) => {
      const build = base === driver.BASE ? 'candidate' : 'reference';
      let result;
      for (let flight = 1; ; flight++) {
        try {
          result = await (up && flight === 1 ? measure(up, base, city, { ends }) : measure(await upOne(base, city), base, city));
          break;
        } catch (err) {
          if (!(guard || smoke) || !traceFault(err) || flight >= 3) throw err;
          console.log(`guard: ${build} ${city}: its trace could not be read (${err.message}); flown once more`);
        }
      }
      ((base === driver.BASE ? candidate : reference)[city] ??= []).push(result);
      kept?.add(build, city, result);
    };
    // flights in a row: their pages load side by side and then fly one after the other. One that waits, or has flown, draws nothing
    // and stays open until both have flown, so each flies beside the same. Once a city was slow the time is short: the lanes' work,
    // no gate's, is held while they load.
    let short = false;
    const holdLoad = async loads => {
      const breath = heldAt + BREATH_MS - now();
      if (breath > 0) await sleep(breath);
      const letGo = await holdLanes();
      await loads;
      letGo();
      heldAt = now();
    };
    const flyAll = async flights => {
      for (let at = 0; at < flights.length; at += PARKED) {
        const pair = flights.slice(at, at + PARKED);
        const asked = now();
        const loads = Promise.allSettled(
          pair.map(async ([base, city]) => {
            const up = await raise(browser, base, city);
            await up.page.evaluate(parkFrames, true); // at once: its frames slow the page that still loads
            return up;
          }),
        );
        if (short && holdLanes) await holdLoad(loads);
        const raised = await loads;
        spent.pagesMs += now() - asked;
        const ups = raised.map(one => one.value);
        try {
          const lost = raised.find(one => one.status === 'rejected');
          if (lost) throw lost.reason;
          for (const [i, [base, city]] of pair.entries()) {
            await ups[i].page.evaluate(parkFrames, false);
            await flyOne(base, city, ups[i], i === pair.length - 1 ? ups.map(up => up.page) : []);
          }
        } catch (err) {
          for (const up of ups) await up?.page.close().catch(() => {});
          throw err;
        }
      }
    };
    // one pass of a city on each build, the build that flies first alternating by city and then by pass, so neither build always
    // flies first or last on a machine whose load drifts (a city's first flight is its coldest: its programs and files new)
    const flyPass = async (city, pass, of) => {
      const referenceFirst = passCount > 1 ? routes.indexOf(city) % 2 === 0 : city === routes[0];
      const builds = baseline ? (referenceFirst ? [baseline, driver.BASE] : [driver.BASE, baseline]) : [driver.BASE];
      for (const base of pass % 2 ? builds : [...builds].reverse()) {
        const build = base === driver.BASE ? 'candidate' : 'reference';
        if (guard) console.log(`guard: ${build} ${city}${of > 1 ? ` pass ${pass} of ${of}` : ''} ${base}`);
        await flyOne(base, city);
      }
    };
    // A slow route is flown once more alone after a bounded wait for the host to fall quiet: the host is shared with other
    // runs, and a retry under the load that slowed the first flight fails the same way.
    const retryAlone = async (mode, city) => {
      // beside a hush nothing of the others runs: there is no quiet to wait for
      console.log(holdOthers ? `${mode}: ${city} flown once more` : retryLine(mode, city, await hostQuiet()));
      await flyPass(city, passCount + 1, passCount + 1);
    };
    const flightHosts = cities => describeFlightHosts(cities, { candidate, reference });
    // the failures, then how busy the host was in every flight over each route that failed
    const failureMessage = (mode, failures, flown) =>
      [...failures, ...failingRoutes(failures, flown).map(city => `${mode}: ${flightHosts([city])}`)].join('\n');
    const startedAt = now();
    const budgetMs = budgetSeconds(argv, smoke) * 1000;
    const flown = [];
    const warnings = [],
      clocked = [];
    const judge = (cities, pairCut = false) => {
      warnings.length = clocked.length = 0;
      return compareFlights(reference, candidate, {
        routes: cities,
        directions: activeDirections,
        gpuPattern,
        gpuLabel,
        sharedFloor,
        pairCut,
        clocked,
        ...slacks,
        warnings,
      });
    };
    // every pass's figures, leg by leg, once compareFlights has found every leg whole
    const tellFigures = (mode, cities) => {
      for (const city of cities)
        for (const [i, direction] of activeDirections.entries()) {
          const legs = runs => runs[city].map(run => run.legs[i]);
          console.log(`${mode}: ${city} ${direction}: ${describeLeg(legs(reference), legs(candidate))}`);
        }
      for (const line of clocked) console.log(`${mode}: ${line}`);
      for (const warning of warnings) console.log(`${mode}: warning: ${warning}`);
    };
    if (smoke && baseline) {
      const before = routes.filter(city => candidate[city]);
      if (before.length)
        console.log(
          `smoke: flown before a stop, and not again: ${before.map(city => `${city} ${candidate[city].length} + ${reference[city]?.length ?? 0}`).join(', ')}`,
        );
      await flyAll(routes.filter(city => !candidate[city]).map(city => [driver.BASE, city]));
      const slow = failingRoutes(smokeFailures(candidate, { routes, directions: activeDirections, fpsFloor: FPS_FLOOR }), routes);
      if (!slow.length) {
        kept?.drop();
        console.log(`smoke: flown=${routes.join(',')}`);
        console.log(`smoke: all ${routes.length * activeDirections.length} short flight leg(s) passed`);
        return;
      }
      const there = referenceRoutes && !slow.every(city => reference[city]) ? await referenceRoutes() : slow;
      console.log(`smoke: ${slow.join(',')} slow on try 1 (${describeFlightHosts(slow, { candidate })}): by turns beside ${baseline}`);
      for (const city of slow) assert.ok(there.includes(city), `${city}: slow, and the reference has no such route to fly beside it`);
      short = true;
      await flyAll(slow.filter(city => !reference[city]).map(city => [baseline, city]));
      // An uneven pair judges the work beside it: it is flown again, whichever build had that work, and the new pair stands in its
      // place, so no build is judged on fewer pairs. A pass on it is taken as it stands once the time is over, a failure never.
      const tries = {};
      const flyEven = async city => {
        const flights = [candidate[city], reference[city]];
        const beside = k => flights.map(build => build[k].host.others);
        for (tries[city] ??= 0; tries[city] < EVEN_TRIES; tries[city]++) {
          const uneven = flights[0].findIndex((_, k) => Math.abs(beside(k)[0] - beside(k)[1]) > UNEVEN_CORES);
          if (uneven < 0 || (now() - startedAt > budgetMs && !judge([city], true).length)) return;
          const [lane, main] = beside(uneven).map(cores => cores.toFixed(1));
          console.log(
            `smoke: ${city}: a pair of flights does not count, other work kept ${lane} cores busy beside the lane's and ${main} beside main's: flown again`,
          );
          await flyAll((uneven % 2 ? [baseline, driver.BASE] : [driver.BASE, baseline]).map(base => [base, city]));
          for (const build of flights) build[uneven] = build.pop();
        }
      };
      for (const city of slow) await flyEven(city);
      const behind = city => candidate[city][0].legs.some((leg, i) => leg.fps < reference[city][0].legs[i].fps);
      // a city that would fail as it stands has its second pair before one that is only behind
      const failing = slow.filter(city => judge([city]).length);
      const open = [...failing, ...slow.filter(city => !failing.includes(city) && behind(city))].filter(city => candidate[city].length < 2);
      const flightMs = (now() - startedAt) / Math.max(1, spent.flights);
      for (const [i, city] of open.entries()) {
        if (now() - startedAt + 2 * flightMs > budgetMs) {
          console.log(
            `smoke: ${open.slice(i).join(',')} judged on one pair: a second would end after the ${Math.round(budgetMs / 1000)} s these flights have`,
          );
          break;
        }
        await flyAll([baseline, driver.BASE].map(base => [base, city]));
        await flyEven(city);
      }
      // Two pairs of recorded flights failed an equal build in one slow city of six, three do in one of sixteen
      for (const city of slow)
        for (let flownPairs; (flownPairs = candidate[city].length) < FAILING_PAIRS && judge([city], true).length; ) {
          console.log(
            `smoke: ${city} fails on ${flownPairs === 1 ? 'one pair' : `${flownPairs} pairs`}: flown again, ${FAILING_PAIRS} settle it`,
          );
          await flyAll((flownPairs % 2 ? [baseline, driver.BASE] : [driver.BASE, baseline]).map(base => [base, city]));
          await flyEven(city);
        }
      const failures = judge(slow, true);
      kept?.drop();
      tellFigures('smoke', slow);
      if (failures.length) throw new Error(failureMessage('smoke', failures, slow));
      console.log(`smoke: ${slow.join(',')} flown beside the reference: nothing slower than it (${flightHosts(slow)})`);
      return;
    }
    for (const city of snapshotRoute ? [snapshotRoute] : routes) {
      if (smoke && flown.length > 0 && now() - startedAt >= budgetMs) {
        console.log(`smoke: reached ${Math.round(budgetMs / 1000)} s budget after ${flown.join(', ')}; stopping`);
        break;
      }
      if (without) {
        const trials = city === routes[0] ? [null, without] : [without, null];
        const results = [];
        for (const pass of trials)
          results.push(await measure(await upOne(driver.BASE, city, pass), driver.BASE, city, { withoutPass: pass }));
        assert.deepEqual(results[0].centre, results[1].centre, city + ': different flight routes');
        continue;
      }
      for (let pass = 1; pass <= passCount; pass++) await flyPass(city, pass, passCount);
      flown.push(city);
    }
    if (guard) {
      let failures = judge(routes);
      // Any slow leg (even on a single-pass run) is flown once more alone before it fails, so transient load never fails a lane.
      const again = failingRoutes(failures, routes);
      if (again.length) {
        console.log(`guard: ${again.join(', ')} failed a leg: each flown once more alone before the guard judges (${flightHosts(again)})`);
        for (const city of again) await retryAlone('guard', city);
        failures = judge(routes);
      }
      tellFigures('guard', routes);
      if (failures.length) throw new Error(failureMessage('guard', failures, routes));
      console.log(`guard: all ${routes.length * activeDirections.length} flight legs passed`);
    } else if (smoke) {
      let failures = smokeFailures(candidate, { routes: flown, directions: activeDirections, fpsFloor: FPS_FLOOR });
      const again = failingRoutes(failures, flown);
      if (again.length) {
        console.log(`smoke: ${again.join(', ')} slow on try 1: each flown once more alone before failing (${flightHosts(again)})`);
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
    const seconds = ms => `${Math.round(ms / 1000)} s`;
    if (smoke && spent.flights)
      console.log(
        `smoke: ${spent.flights} flights, ${seconds(spent.pagesMs)} until their pages were up, ${seconds(spent.flyingMs)} in the air`,
      );
    await browser.close();
  }
}

module.exports = {
  DIRECTIONS,
  FPS_FLOOR,
  HZ,
  LEG_MS,
  MIN_PRESENTATION_GAP_MS,
  SMOKE_BUDGET_S,
  SMOKE_LEG_MS,
  budgetSeconds,
  collapseDoubledPresentations,
  compareFlights,
  failingRoutes,
  flightTrace,
  parkFrames,
  routesToFly,
  runCityFlights,
  smokeFailures,
  traceFault,
};
