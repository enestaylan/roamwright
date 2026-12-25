'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'),
  http = require('node:http'),
  os = require('os'),
  path = require('path');
const { stringifyYaml } = require('./yaml.cjs');
const {
  SMOKE_BUDGET_S,
  SMOKE_LEG_MS,
  budgetSeconds,
  collapseDoubledPresentations,
  compareFlights,
  failingRoutes,
  flightTrace,
  routesToFly,
  runCityFlights,
  smokeFailures,
  traceFault,
} = require('./flight-guard.cjs');
const { pageOf } = require('./flights-kept.cjs');
const { QUIET_WAIT_S, cpuMeter, describeFlightHosts, ownMeter, quietWait, quietWaitSeconds, retryLine } = require('./flight-host.cjs');
const { executeFlight } = require('./flight-route.cjs');
const { summarizeProfile } = require('./flight-profile.cjs');
const { compareSpeedGuardFiles } = require('./speed-guard.cjs');
const { parseFramePartsArgs } = require('./frame-parts.cjs');

function makeEvents(damageRect = '0,0 3840x2160') {
  const list = [];
  for (const direction of [1, -1]) {
    const start = direction === 1 ? 0 : 13e6;
    list.push({ name: 'city.start.' + direction, ts: start }, { name: 'city.end.' + direction, ts: start + 12e6 });
    for (let i = 0; i < 720; i++) {
      const ts = start + Math.round((i * 1e6) / 60);
      list.push(
        { ts, name: 'DisplayScheduler::BeginFrame', args: { args: { interval_us: 16667 } } },
        { ts, name: 'DirectRenderer::DrawFrame ProcessForOverlays', args: { root_damage_rect: damageRect } },
        { ts, name: 'Display::FrameDisplayed' },
      );
    }
  }
  return list;
}

test('doubled sub-10 ms presentation pairs count once without altering presented FPS', () => {
  const source = makeEvents();
  // Add 30 doubled presentations 2-8 ms after normal 60 Hz refreshes on both legs (as Chrome Metal produces).
  const doubled = [...source];
  for (const base of [0, 13e6]) {
    for (let k = 0; k < 30; k++) {
      const pairTs = base + Math.round((k * 20 * 1e6) / 60) + 2000 + (k % 6) * 1000;
      doubled.push({ ts: pairTs, name: 'Display::FrameDisplayed' });
    }
  }
  const trace = flightTrace();
  trace.collect({ value: doubled });
  const [out, back] = trace.legs(true);
  assert.deepEqual(out, { direction: 'outbound', fps: 60, p99: 16.667, missed: 0 });
  assert.deepEqual(back, { direction: 'return', fps: 60, p99: 16.667, missed: 0 });

  // collapseDoubledPresentations keeps exact counts and rejects exact duplicates (dt === 0).
  const collapsed = collapseDoubledPresentations([0, 3000, 16667, 22000, 33333]);
  assert.deepEqual(collapsed, { shown: [0, 16667, 33333], paired: 2 });
  assert.throws(() => collapseDoubledPresentations([0, 16667, 16667]), /duplicate display timestamps/);

  // Real jittered 60 Hz refreshes (23.5 ms + 9.8 ms = 33.3 ms across two vsync slots) are NOT collapsed.
  const jittered = [0, 23500, 33300, 56800, 66600, 90100, 100000];
  assert.deepEqual(collapseDoubledPresentations(jittered), { shown: jittered, paired: 0 });
});

test('true excess presentations (> 10 ms apart, > expected + 2) still fail on 60 Hz display', () => {
  const list = [];
  for (const direction of [1, -1]) {
    const start = direction === 1 ? 0 : 13e6;
    list.push({ name: 'city.start.' + direction, ts: start }, { name: 'city.end.' + direction, ts: start + 12e6 });
    const count = direction === 1 ? 726 : 720;
    for (let i = 0; i < count; i++) {
      const ts = start + Math.round((i * 12e6) / count);
      list.push(
        { ts, name: 'DisplayScheduler::BeginFrame', args: { args: { interval_us: 16667 } } },
        { ts, name: 'DirectRenderer::DrawFrame ProcessForOverlays', args: { root_damage_rect: '0,0 3840x2160' } },
        { ts, name: 'Display::FrameDisplayed' },
      );
    }
  }
  const trace = flightTrace();
  trace.collect({ value: list });
  assert.throws(() => trace.legs(true), /excess presentations on a 60 Hz display/);
});

test('compareFlights and summarizeProfile evaluate multi-route legs generically', () => {
  const trace = flightTrace();
  trace.collect({ value: makeEvents() });
  const legs = trace.legs(true);
  const makeRun = () => ({
    harbour: { centre: [10, 20], gpu: 'Generic GPU', legs: legs.map(l => ({ ...l })) },
    citadel: { centre: [30, 40], gpu: 'Generic GPU', legs: legs.map(l => ({ ...l })) },
  });
  const ref = makeRun(),
    cand = makeRun();
  assert.deepEqual(compareFlights(ref, cand, { routes: ['harbour', 'citadel'] }), []);
  cand.citadel.legs[0].fps = 52;
  assert.equal(compareFlights(ref, cand, { routes: ['harbour', 'citadel'] }).length, 2);

  // Under the floor on both builds where the floor was set for another machine: a warning naming both, not a failure; the
  // candidate alone under it, or a regression against the reference, still fails.
  const both = makeRun(),
    lane = makeRun(),
    warnings = [];
  both.citadel.legs[0].fps = 50;
  lane.citadel.legs[0].fps = 51;
  assert.deepEqual(compareFlights(both, lane, { routes: ['citadel'], sharedFloor: 'the M5', warnings }), []);
  assert.deepEqual(warnings, [`citadel ${legs[0].direction}: no slower than main, both builds under 55 on the M5: lane 51.0 / main 50.0`]);
  assert.match(compareFlights(both, lane, { routes: ['citadel'] }).join(' '), /below 55 presented FPS/);
  assert.match(compareFlights(ref, lane, { routes: ['citadel'], sharedFloor: 'the M5' }).join(' '), /below 55 presented FPS/);
  lane.citadel.legs[0].fps = 44;
  assert.match(compareFlights(both, lane, { routes: ['citadel'], sharedFloor: 'the M5' }).join(' '), /fell by more than 10%/);

  const summary = summarizeProfile(
    {
      frames: [
        { atMs: 10, scriptMs: 19, streamMs: 1, calls: 50, triangles: 1000, shadowTris: 200, reflectionTris: 0, installed: 1 },
        { atMs: 40, scriptMs: 5, streamMs: 0, calls: 50, triangles: 1000, shadowTris: 200, reflectionTris: 0, installed: 0 },
      ],
      gpu: [{ atMs: 25, ms: 18 }],
    },
    [0, 16, 50],
  );
  assert.equal(summary.presentationGaps.count, 1);
  assert.equal(summary.presentationGaps.overBudgetGpu, 1);
  assert.equal(summary.installedBlocks, 1);
});

test('compareFlights over several passes fails a leg only when every lane pass is worse than every main pass', () => {
  // Two passes a build of one route; each leg holds fps, p99 and missed, and a pass is { centre, gpu, legs }.
  const pass = (fps, p99, missed) => ({
    centre: [10, 20],
    gpu: 'Generic GPU',
    legs: ['outbound', 'return'].map(direction => ({ direction, fps, p99, missed })),
  });
  const judge = (main, lane, options = {}) => compareFlights({ harbour: main }, { harbour: lane }, { routes: ['harbour'], ...options });

  // both lane passes worse than both main passes: every rule and the floor fail, with every pass's figures named
  const steady = [pass(60, 17, 1), pass(59, 18, 3)];
  const failures = judge(steady, [pass(50, 30, 30), pass(51, 25, 25)]);
  assert.equal(failures.length, 8);
  assert.ok(failures.includes('harbour outbound: below 55 presented FPS (lane 50.0, 51.0 / main 60.0, 59.0)'));
  assert.ok(failures.includes('harbour outbound: missed refreshes regressed (lane 30, 25 / main 1, 3)'));
  assert.ok(failures.includes('harbour return: p99 display interval regressed (lane 30.0, 25.0 / main 17.0, 18.0)'));
  assert.ok(failures.includes('harbour return: presented FPS fell by more than 10% (lane 50.0, 51.0 / main 60.0, 59.0)'));

  // one lane pass worse and the other as good as main's worst, in either order: no failure
  assert.deepEqual(judge(steady, [pass(50, 30, 30), pass(59, 18, 3)]), []);
  assert.deepEqual(judge(steady, [pass(59, 18, 3), pass(50, 30, 30)]), []);
  // a noisy main pass excuses a noisy lane pass: lane 30 / main 3 then lane 2 / main 17 is no regression
  assert.deepEqual(judge([pass(60, 17, 3), pass(58, 20, 17)], [pass(57, 22, 30), pass(60, 17, 2)]), []);
  // the lane's best pass still worse than main's worst: a failure
  assert.match(judge([pass(60, 17, 3), pass(58, 20, 5)], [pass(57, 22, 30), pass(57, 22, 9)]).join(' '), /missed refreshes regressed/);

  // the floor, on a machine it was not set for: the lane under it on both passes and main above it on both fails...
  const warnings = [];
  const alone = judge([pass(58, 17, 1), pass(57, 17, 1)], [pass(54, 17, 1), pass(53, 17, 1)], { sharedFloor: 'the M5', warnings });
  assert.deepEqual(alone, [
    'harbour outbound: below 55 presented FPS (lane 54.0, 53.0 / main 58.0, 57.0)',
    'harbour return: below 55 presented FPS (lane 54.0, 53.0 / main 58.0, 57.0)',
  ]);
  assert.deepEqual(warnings, []);
  // ...main under it on a pass too is a warning naming every pass, not a failure...
  assert.deepEqual(judge([pass(54, 17, 1), pass(57, 17, 1)], [pass(54, 17, 1), pass(53, 17, 1)], { sharedFloor: 'the M5', warnings }), []);
  assert.deepEqual(warnings, [
    'harbour outbound: no slower than main, both builds under 55 on the M5: lane 54.0, 53.0 / main 54.0, 57.0',
    'harbour return: no slower than main, both builds under 55 on the M5: lane 54.0, 53.0 / main 54.0, 57.0',
  ]);
  // ...unless its median is behind main's by more than the flights' own spread, at least 2 and at most 4 FPS...
  const hot = (main, lane, more = {}) => {
    const card = { mhz: 1185, most: 1620, heat: 2 };
    const flights = figures => figures.map(each => ({ ...pass(...each), host: { card } }));
    const said = [];
    return [judge(flights(main), flights(lane), { sharedFloor: 'the M5', missedSlack: 10, p99SlackMs: 4, warnings: said, ...more }), said];
  };
  const slower = [
    [51.8, 39.9, 41],
    [52.1, 39.4, 39],
  ];
  assert.match(
    hot(slower, [
      [46.9, 39.9, 49],
      [47.1, 39.6, 48],
    ])[0][0],
    /^harbour outbound: 5\.0 FPS slower than main, more than the flights' 2\.0, .*heat 2/,
  );
  assert.match(
    hot(
      [
        [49, 39.9, 41],
        [54.5, 39.4, 39],
      ],
      [
        [44.5, 39.9, 49],
        [49, 39.6, 48],
      ],
    )[0][0],
    /5\.0 FPS slower than main, more than the flights' 4\.0/,
  );
  assert.match(hot([slower[0]], [[46.9, 39.9, 49]])[0][0], /4\.9 FPS slower than main, more than the flights' 4\.0/);
  // ...or its p99 is longer in every pair. A lane that a hot M5 gave the first figures is behind by less than the spread; its
  // slowest frames took a refresh longer both times, which fails, and once is told
  const main = [
    [56.1, 39.9, 19],
    [52.2, 39.4, 39],
  ];
  const [longer] = hot(main, [
    [50.9, 56.3, 46],
    [50.2, 56.2, 49],
  ]);
  assert.equal(longer[0], 'harbour outbound: p99 display interval regressed (lane 56.3, 56.2 / main 39.9, 39.4 at 1185 MHz)');
  assert.equal(longer.length, 2, 'one for each leg');
  assert.equal(
    hot(
      [
        [56.1, 39.9, 19],
        [52.2, 56.3, 39],
      ],
      [
        [50.9, 56.3, 46],
        [50.2, 73, 49],
      ],
    )[0].length,
    2,
    'each beside its own',
  );
  const [none, said] = hot(main, [
    [50.9, 56.3, 46],
    [50.2, 39.6, 49],
  ]);
  assert.deepEqual(none, []);
  assert.deepEqual(said.slice(0, 2), [
    'harbour outbound: no slower than main, both builds under 55 on the M5, heat 2: lane 50.9, 50.2 / main 56.1, 52.2 at 1185 MHz',
    'harbour outbound: p99 display interval regressed in one pair of flights only (lane 56.3, 39.6 / main 39.9, 39.4 at 1185 MHz)',
  ]);
  // so are its missed refreshes: more in both pairs, each beside its own, fail; in one they are told
  const refreshes = (...missed) => missed.map(each => [50, 39.9, each]);
  const [missing] = hot(refreshes(68, 34), refreshes(82, 46));
  assert.equal(missing[0], 'harbour outbound: missed refreshes regressed (lane 82, 46 / main 68, 34 at 1185 MHz)');
  const [once, onceSaid] = hot(refreshes(68, 34), refreshes(82, 44));
  assert.deepEqual(once, []);
  assert.equal(
    onceSaid[1],
    'harbour outbound: missed refreshes regressed in one pair of flights only (lane 82, 44 / main 68, 34 at 1185 MHz)',
  );
  // one pair alone fails as it stands, for the second to settle; where no time was left for that it is told, unless FPS fell too
  assert.equal(
    hot([[46.5, 42.3, 68]], [[43.6, 45.5, 82]])[0][0],
    'harbour outbound: missed refreshes regressed (lane 82 / main 68 at 1185 MHz)',
  );
  const [cut, cutSaid] = hot([[46.5, 42.3, 68]], [[43.6, 45.5, 82]], { pairCut: true });
  assert.deepEqual(cut, []);
  assert.equal(cutSaid[1], 'harbour outbound: missed refreshes regressed in one pair of flights only (lane 82 / main 68 at 1185 MHz)');
  assert.equal(hot([[46.5, 42.3, 68]], [[42, 45.5, 82]], { pairCut: true })[0].length, 4, 'FPS and missed refreshes, on each leg');
  // ...and the lane under it on one pass only is not under it
  assert.deepEqual(judge([pass(58, 17, 1), pass(57, 17, 1)], [pass(54, 17, 1), pass(57, 17, 1)], { sharedFloor: 'the M5' }), []);

  // every pass is checked whole and over the same route
  assert.throws(() => judge(steady, [pass(60, 17, 1), { ...pass(60, 17, 1), centre: [11, 20] }]), /different flight routes/);
  assert.throws(() => judge(steady, [pass(60, 17, 1), { ...pass(60, 17, 1), legs: [] }]), /expected both legs/);
  assert.throws(() => judge([], [pass(60, 17, 1)]), /Missing flight over harbour/);
});

test('a leg the card held on both builds is judged at one clock of the card, and a true loss is found at any clock', () => {
  // a build's flights over one route: fps, p99, missed, the card's clock, busy cores, and the browser's own where they were read
  const flights = figures =>
    figures.map(([fps, p99, missed, mhz, busy, own, share]) => ({
      centre: [10, 20],
      gpu: 'Apple M5 Pro',
      legs: [{ direction: 'outbound', fps, p99, missed }],
      host: { busy, own, card: mhz ? { mhz, most: 1620, heat: 2, share } : null },
    }));
  const judge = (lane, main, more = {}) => {
    const warnings = [],
      clocked = [];
    const options = { directions: ['outbound'], sharedFloor: 'the M5', missedSlack: 10, p99SlackMs: 4, warnings, clocked, ...more };
    return { failures: compareFlights({ city: flights(main) }, { city: flights(lane) }, options), warnings, clocked };
  };
  // recorded: a lane that only plants, flown twice while the hot card gave main the faster clocks. The first run's one pair over
  // one city and its two over another, whose clocks were not kept...
  assert.deepEqual(judge([[43.6, 45.5, 82, 1059, 5.8]], [[46.5, 42.3, 68, 1099, 5.1]]).failures, []);
  const kept = judge(
    [
      [48.4, 45.4, 58],
      [51.2, 44, 44],
    ],
    [
      [48.8, 52, 56],
      [53.2, 33.9, 34],
    ],
  );
  assert.deepEqual([kept.failures, kept.clocked], [[], []]);
  // ...then the second run's
  const lane = [
    [46.8, 41.9, 66, 1059, 5.2],
    [50.3, 39.5, 49, 1138, 5.2],
  ];
  const main = [
    [53.6, 36, 32, 1182, 3.5],
    [55.2, 23.6, 24, 1226, 3.4],
  ];
  const second = judge(lane, main);
  assert.deepEqual(second.failures, []);
  assert.deepEqual(second.clocked, [
    'city outbound: at 1204 MHz: FPS lane 53.2, 53.2 / main 54.6, 54.2; p99 ms lane 36.9, 37.3 / main 35.3, 24.0; missed lane 34, 34 / main 27, 29',
  ]);
  const hotCard = [
    [46.9, 52.7, 66, 1124, 2.7],
    [54.1, 21.9, 30, 1225],
  ];
  const mains = [
    [53.4, 23, 33, 1224],
    [53.9, 21.8, 31, 1222],
  ];
  assert.deepEqual(judge(hotCard, mains).failures, []);

  // ...and those of a lane with waterfalls: one pair, main at the display's rate on a clock a ninth faster. Its slowest frames are
  // for a second pair to settle, and told where there is no time for one
  const falls = [[[54.2, 55.8, 29, 1142, 5.6]], [[59.9, 27.4, 0, 1271, 2.9]]];
  assert.deepEqual(judge(...falls).failures, ['city outbound: p99 display interval regressed (lane 50.1 / main 27.4 at 1271 MHz)']);
  const cut = judge(...falls, { pairCut: true });
  assert.deepEqual(cut.failures, []);
  assert.equal(
    cut.clocked[0],
    'city outbound: at 1271 MHz: FPS lane 60.0 / main 59.9; p99 ms lane 50.1 / main 27.4; missed lane 0 / main 0',
  );
  // main at the display's rate with the card resting a sixth of the time costs less than the lane that needs all of it
  const spare = judge([[50, 40, 50, 1200, 3, 2, 0.97]], [[59.9, 17, 0, 1200, 3, 2, 0.81]], { pairCut: true });
  assert.match(spare.failures[0], /below 55 presented FPS \(lane 50\.0 \/ main 60\.0 at 1200 MHz\)/);
  const hidden = judge([[53, 40, 35, 1100, 3, 2, 0.97]], [[56, 30, 20, 1200, 3, 2, 0.88]], { pairCut: true });
  assert.match(hidden.clocked[0], /FPS lane 57\.8 \/ main 60\.0/, 'what main had to spare is counted for it');

  // recorded: one build beside itself. Its p99 is longer in both pairs, by less than its own flights differ: told, not failed
  const itself = judge(
    [
      [53, 53.3, 35, 1228, 4.8, 1.3, 1],
      [49.7, 49.4, 52, 1188, 5.9, 1.4, 1],
    ],
    [
      [50.8, 50.1, 46, 1174, 5.7, 1.4, 1],
      [52.4, 41.5, 38, 1206, 5.4, 1.4, 1],
    ],
  );
  assert.deepEqual(itself.failures, []);
  assert.ok(itself.warnings.some(said => /p99 display interval regressed by no more than one build's own flights differ/.test(said)));

  // recorded: a lane that draws nothing new there, its first flight on the fullest machine. Two pairs fail its p99, as they do one
  // equal build in six, and a third like the rest settles it
  const search = [
    [
      [44.2, 76.3, 79, 1061, 8.3, 1.9, 0.99],
      [52.5, 42.7, 38, 1182, 3.4, 1.5, 1],
      [52.5, 42.7, 38, 1182, 3.4, 1.5, 1],
    ],
    [
      [50.7, 46.7, 47, 1167, 4, 1.5, 1],
      [53, 24.2, 35, 1140, 4.2, 1.5, 1],
      [50.7, 46.7, 47, 1167, 4, 1.5, 1],
    ],
  ];
  assert.match(judge(...search.map(runs => runs.slice(0, 2))).failures[0], /^city outbound: p99 display interval regressed/);
  assert.deepEqual(judge(...search).failures, []);
  // recorded: one that loses 4 FPS of 51 in both pairs. A third pair in which it leads by 3 does not take that back
  const slower = [
    [
      [48, 54.8, 60, 1163, 4, 0.7, 1],
      [45.9, 39.8, 71, 1104, 4.9, 0.8, 1],
    ],
    [
      [50.6, 46.9, 47, 1098, 3.7, 0.7, 1],
      [51.9, 23.8, 41, 1189, 4.1, 0.9, 1],
    ],
  ];
  for (const third of [null, [48, 40, 60, 1144, 4, 0.8, 1], [53, 30, 35, 1144, 4, 0.8, 1]])
    assert.match(
      judge(...slower.map((runs, i) => (third ? [...runs, i ? [50, 25, 50, 1144, 4, 0.8, 1] : third] : runs))).failures[0],
      /FPS slower than main/,
    );

  // recorded: slowest frames a refresh longer in both flights, all at one clock
  const longer = [
    [50.9, 56.3, 46, 1185, 5],
    [50.2, 56.2, 49, 1185, 5],
  ];
  const steady = [
    [56.1, 39.9, 19, 1185, 5],
    [52.2, 39.4, 39, 1185, 5],
  ];
  assert.match(
    judge(longer, steady).failures.join(' '),
    /p99 display interval regressed \(lane 56\.3, 56\.2 \/ main 39\.9, 39\.4 at 1185 MHz\)/,
  );
  // a frame that costs the card a twentieth more is found at one clock, and at the clocks of the second run above
  const costing = (more, flown) =>
    flown.map(([fps, p99, missed, ...rest]) => [fps / more, p99 * more, 300 - (300 - missed) / more, ...rest]);
  const whole = runs => runs.map(([fps, p99, missed, ...rest]) => [fps, p99, Math.round(missed), ...rest]);
  const even = main.map(([, , , , ...rest]) => [53.6, 36, 32, 1182, ...rest]);
  assert.match(judge(whole(costing(1.05, even)), even).failures[0], /2\.6 FPS slower than main, more than the flights' 2\.0/);
  assert.deepEqual(judge(whole(costing(1.03, even)), even).failures, []);
  const hot = [1059, 1138].map(mhz => [(53.6 * mhz) / 1182, (36 * 1182) / mhz, 300 - (268 * mhz) / 1182, mhz, 5.2]);
  assert.deepEqual(judge(whole(hot), even).failures, []);
  assert.match(judge(whole(costing(1.05, hot)), even).failures[0], /2\.6 FPS slower than main, more than the flights' 2\.0/);
  // ...also when the lane had the faster clocks, which hide it in the figures as flown
  const cool = [1240, 1240].map(mhz => [(53.6 * mhz) / 1182, (36 * 1182) / mhz, 300 - (268 * mhz) / 1182, mhz, 5.2]);
  assert.match(judge(whole(costing(1.05, cool)), even).failures[0], /2\.6 FPS slower than main/);

  // a slower clock that is the lane's own doing excuses nothing: its page keeps the processors busier, or leaves the card idle
  const own = judge(
    lane.map(run => [...run, 4.8]),
    main.map(run => [...run, 3.1]),
  );
  assert.match(own.failures[0], /5\.9 FPS slower than main/);
  assert.deepEqual(own.clocked, ["city outbound: judged as flown: the lane's own page keeps 1.7 more cores busy"]);
  const idle = judge(
    lane.map(run => [...run, 3, 0.8]),
    main.map(run => [...run, 3, 0.97]),
  );
  assert.match(idle.failures[0], /5\.9 FPS slower than main/);
  assert.deepEqual(idle.clocked, ["city outbound: judged as flown: the card worked 17% less of the lane's flights"]);
  // recorded: two equal builds whose card had time to spare, the lane's flights on the faster clocks
  const rested = judge(
    [
      [56.1, 40, 40, 1276, 6, 0.9, 0.95],
      [56.9, 38, 35, 1338, 5, 0.9, 0.94],
      [58.1, 32, 20, 1339, 3, 0.9, 0.95],
    ],
    [
      [54.7, 44, 40, 1221, 5, 0.8, 0.96],
      [58.8, 30, 12, 1350, 6, 1, 0.94],
      [54, 45, 60, 1189, 6, 1.1, 0.96],
    ],
  );
  assert.deepEqual(
    [rested.failures, rested.clocked],
    [[], ["city outbound: judged as flown: the display held part of both builds' flights"]],
  );
});

test('compareFlights with fixed slacks judges missed refreshes and p99 by allowances, and only where they are given', () => {
  // One leg's two passes a build, given as six pairs: lane fps, main fps, lane p99, main p99, lane missed, main missed.
  const leg = (laneFps, mainFps, laneP99, mainP99, laneMissed, mainMissed) => {
    const runs = (fps, p99, missed) =>
      fps.map((_, i) => ({
        centre: [10, 20],
        gpu: 'Generic GPU',
        legs: ['outbound', 'return'].map(direction => ({ direction, fps: fps[i], p99: p99[i], missed: missed[i] })),
      }));
    return { main: { harbour: runs(mainFps, mainP99, mainMissed) }, lane: { harbour: runs(laneFps, laneP99, laneMissed) } };
  };
  const judge = ({ main, lane }, options = {}) => compareFlights(main, lane, { routes: ['harbour'], ...options });
  const noisy = { missedSlack: 10, p99SlackMs: 4 };

  // inside the slack: the lane's best pass 10 missed and 4 ms over main's worst
  const inside = leg([60, 60], [60, 60], [29, 30], [25, 24], [15, 12], [2, 1]);
  assert.deepEqual(judge(inside, noisy), []);
  // beyond it: one more missed refresh, or a little more p99, fails that rule alone, on both legs
  assert.deepEqual(judge(leg([60, 60], [60, 60], [29, 30], [25, 24], [15, 13], [2, 1]), noisy), [
    'harbour outbound: missed refreshes regressed (lane 15, 13 / main 2, 1)',
    'harbour return: missed refreshes regressed (lane 15, 13 / main 2, 1)',
  ]);
  assert.deepEqual(judge(leg([60, 60], [60, 60], [29.1, 30], [25, 24], [15, 12], [2, 1]), noisy), [
    'harbour outbound: p99 display interval regressed (lane 29.1, 30.0 / main 25.0, 24.0)',
    'harbour return: p99 display interval regressed (lane 29.1, 30.0 / main 25.0, 24.0)',
  ]);
  // the FPS rule and the floor keep no slack
  const slow = judge(leg([52, 53], [60, 60], [25, 25], [25, 25], [0, 0], [0, 0]), noisy).join(' ');
  assert.match(slow, /below 55 presented FPS/);
  assert.match(slow, /presented FPS fell by more than 10%/);

  // without the slacks (the quiet Mac's m1) the default allowances judge the same figures
  assert.equal(judge(inside).length, 4);
  assert.deepEqual(judge(leg([60, 60], [60, 60], [25, 25], [25, 25], [3, 4], [1, 1])), [
    'harbour outbound: missed refreshes regressed (lane 3, 4 / main 1, 1)',
    'harbour return: missed refreshes regressed (lane 3, 4 / main 1, 1)',
  ]);
  assert.throws(() => judge(inside, { missedSlack: -1 }), /missedSlack must be a number of 0 or more/);
  assert.throws(() => judge(inside, { p99SlackMs: NaN }), /p99SlackMs must be a number of 0 or more/);

  // the five legs that three runs of identical pages on the remote Mac failed by the default allowances pass with its slacks
  for (const measured of [
    leg([59.2, 59.8], [60.0, 60.0], [30.8, 24.9], [24.6, 25.1], [10, 2], [0, 0]),
    leg([59.4, 59.3], [59.9, 59.6], [26.3, 26.0], [24.9, 30.6], [7, 9], [1, 5]),
    leg([59.7, 59.7], [59.9, 59.8], [29.0, 25.0], [24.7, 25.9], [4, 4], [1, 2]),
    leg([59.7, 59.9], [60.0, 60.1], [25.1, 25.1], [24.5, 24.9], [4, 2], [0, 0]),
    leg([59.0, 59.4], [60.0, 60.1], [30.3, 28.2], [24.8, 24.7], [12, 8], [0, 0]),
  ]) {
    assert.notDeepEqual(judge(measured), []);
    assert.deepEqual(judge(measured, noisy), []);
  }
});

test('compareSpeedGuardFiles enforces the 55 FPS floor, baseline tolerance, and keep mode', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-guard-test-'));
  try {
    const measured = path.join(dir, 'guard.yaml'),
      baseline = path.join(dir, 'baseline.yaml');
    const baseData = {
      when: '2026-12-01T00:00:00Z',
      commit: 'abc123',
      frame: { 'harbour, noon': 12.5 },
      load: { harbour: 2100 },
      heap: { harbour: 120 },
      backing: { harbour: 80 },
      calls: { 'harbour, noon': 180 },
      tris: { 'harbour, noon': 1200000 },
    };
    fs.writeFileSync(measured, stringifyYaml(baseData));
    assert.equal(compareSpeedGuardFiles({ measuredPath: measured, baselinePath: baseline, mode: 'keep' }).exitCode, 0);
    assert.equal(compareSpeedGuardFiles({ measuredPath: measured, baselinePath: baseline }).exitCode, 0);

    // Regression over 10% + slack fails
    fs.writeFileSync(measured, stringifyYaml({ ...baseData, frame: { 'harbour, noon': 15.5 } }));
    const regressed = compareSpeedGuardFiles({ measuredPath: measured, baselinePath: baseline });
    assert.equal(regressed.exitCode, 1);
    assert.equal(regressed.worse, 1);

    // Under 55 FPS (> 18.18 ms) fails even in keep mode
    fs.writeFileSync(measured, stringifyYaml({ ...baseData, frame: { 'harbour, noon': 19.0 } }));
    const slow = compareSpeedGuardFiles({ measuredPath: measured, baselinePath: baseline, mode: 'keep' });
    assert.equal(slow.exitCode, 1);
    assert.equal(slow.slow, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('parseFramePartsArgs parses routes, cuts, phone mode, and explicit points', () => {
  const parsed = parseFramePartsArgs(['location/town', 'route', '--whole', '--cut=a|b|c'], {
    routes: { 'location/town': [100, 200] },
  });
  assert.equal(parsed.address, 'location/town');
  assert.equal(parsed.points.length, 3);
  assert.equal(parsed.wholeOnly, true);
  assert.deepEqual(parsed.cuts, [['a', 'b', 'c']]);

  const phone = parseFramePartsArgs(['location/town', 'here', '--phone']);
  assert.deepEqual(phone.size, [932, 430, 3]);
  assert.equal(phone.quality, 'medium');
  assert.deepEqual(phone.points, [[null, null, null, null, null]]);
  assert.equal(phone.sceneAt, null);

  const beat = parseFramePartsArgs(['scene/event', 'here', '--phone', '--scene-at=55.5']);
  assert.equal(beat.sceneAt, 55.5);
  assert.throws(() => parseFramePartsArgs(['scene/event', 'here', '--scene-at=later']), /Invalid --scene-at/);
});

test('flight profile counts a completed block only after its last upload and installation', () => {
  const cell = { x: 12, z: 24, rank: 180, bytes: 100 };
  const pending = { sending: {}, c: cell, lean: true, ticket: {} };
  const next = { sending: {}, c: cell, lean: false, ticket: {} };
  const finish = job => {
    job.sending = null;
  };
  const quarter = {
    update(job, bytes, ready) {
      this.sendMore(job, bytes);
      if (ready) finish(job);
    },
    batches: { wall: { stepUpload: (_, bytes) => bytes } },
    sendMore(job, bytes) {
      return this.batches.wall.stepUpload(job.ticket, bytes);
    },
    beyond: () => 0,
    drop() {},
    pack() {},
  };
  const gl = { getExtension: () => null, bufferData() {}, texSubImage2D() {}, linkProgram() {}, copyBufferSubData() {} };
  const renderer = {
    getContext: () => gl,
    shadowMap: { render() {} },
    info: { render: { calls: 0, triangles: 0 } },
    render() {},
  };
  const window = { APP: { renderer, quarters: [quarter], frameStats: { script: 0, n: 1 } } };
  const { installFlightProfile } = require('./flight-profile.cjs');
  require('node:vm').runInNewContext(`(${installFlightProfile})()`, { window, performance });
  const profile = window.flightProfile.begin(performance.now());
  gl.bufferData();
  gl.copyBufferSubData(1, 2, 0, 4, 2048);
  gl.copyBufferSubData(1, 2, 4, 64, 32);
  gl.texSubImage2D();
  quarter.update(pending, 75, false);
  window.flightProfile.sample();
  quarter.update(pending, 25, true);
  quarter.drop(cell, 1);
  quarter.update(next, 10, true);
  window.flightProfile.sample();
  window.flightProfile.end();
  assert.deepEqual(
    Array.from(profile.frames, f => [f.bufferStores, f.gpuCopyBytes, f.textureWrites, f.programLinks]),
    [
      [1, 2080, 1, 0],
      [0, 0, 0, 0],
    ],
  );
  assert.equal(summarizeProfile(profile, []).blockUploadBytes, 110);
  assert.deepEqual(
    Array.from(profile.writes, w => [w.frame, w.quarter, w.x, w.z, w.kind, w.lean, w.ticket, w.bytes]),
    [
      [0, 0, 12, 24, 'wall', true, 0, 75],
      [1, 0, 12, 24, 'wall', true, 0, 25],
      [1, 0, 12, 24, 'wall', false, 1, 10],
    ],
  );
  assert.deepEqual(
    Array.from(profile.drops, d => [d.frame, d.kinds, d.beyond, d.bytesHeld]),
    [[1, 1, 0, 100]],
  );
  assert.deepEqual(
    Array.from(profile.frames, f => [f.installed, f.blockUploadBytes]),
    [
      [0, 75],
      [2, 35],
    ],
  );
});

test('flight profile attributes exact GL submissions to scene, mirror, post and each shadow light', () => {
  const renderer = {
    info: { render: { calls: 0, triangles: 0 } },
    shadowMap: {},
  };
  const note = (vertices, instances = 1) => {
    renderer.info.render.calls++;
    renderer.info.render.triangles += (vertices * instances) / 3;
  };
  const gl = {
    TRIANGLES: 4,
    getExtension: () => null,
    drawArrays: (mode, first, count) => note(count),
    drawElements: (mode, count) => note(count),
    drawArraysInstanced: (mode, first, count, instances) => note(count, instances),
    drawElementsInstanced: (mode, count, type, offset, instances) => note(count, instances),
  };
  renderer.getContext = () => gl;
  const lights = [0, 1].map(() => ({ shadow: { getCamera: () => ({}) } }));
  renderer.shadowMap.render = () => {
    lights[0].shadow.getCamera();
    gl.drawElements(gl.TRIANGLES, 60);
    lights[1].shadow.getCamera();
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 90, 2);
  };
  const scene = {},
    camera = { position: { x: 0 } },
    mirrorCamera = {};
  renderer.render = (world, lens) => {
    if (lens === camera) {
      renderer.shadowMap.render(lights);
      gl.drawElements(gl.TRIANGLES, 300);
    } else {
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 120, 3);
    }
  };
  const composer = {
    render() {
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
  };
  const window = {
    APP: {
      renderer,
      scene,
      camera,
      mirror: { cam: mirrorCamera },
      post: { composer },
      quarters: [],
      frameStats: { script: 0, n: 1 },
    },
  };
  const { installFlightProfile, summarizeProfile } = require('./flight-profile.cjs');
  require('node:vm').runInNewContext(`(${installFlightProfile})()`, { window, performance });
  const profile = window.flightProfile.begin(performance.now());
  renderer.render(scene, camera);
  composer.render();
  renderer.render(scene, mirrorCamera);
  window.flightProfile.sample();
  window.flightProfile.end();
  const work = profile.frames[0].passes;
  assert.deepEqual({ ...work.scene }, { calls: 1, triangles: 100, vertices: 300 });
  assert.deepEqual({ ...work.mirror }, { calls: 1, triangles: 120, vertices: 360 });
  assert.deepEqual({ ...work.post }, { calls: 1, triangles: 2, vertices: 6 });
  assert.deepEqual({ ...work.shadows[0] }, { calls: 1, triangles: 20, vertices: 60 });
  assert.deepEqual({ ...work.shadows[1] }, { calls: 1, triangles: 60, vertices: 180 });
  assert.equal(profile.frames[0].shadowTris, 80);
  assert.equal(profile.frames[0].reflectionTris, 120);
  const summary = summarizeProfile(profile, []);
  assert.equal(summary.passes.shadows[1].vertices.median, 180);
  assert.equal(summary.passes.mirror.frames, 1);
});

test('held windows measure the presented frames at each stationary control', () => {
  const trace = flightTrace();
  const value = [];
  const offsets = [500, 0, -500];
  for (const i of offsets.keys()) {
    const start = i * 5e6;
    value.push({ ts: start, name: 'city.start.held' + i }, { ts: start + 3e6, name: 'city.end.held' + i });
    for (let frame = 0; frame < 180; frame++) {
      const ts = start + Math.round((frame * 1e6) / 60);
      value.push(
        { ts, name: 'Display::FrameDisplayed' },
        { ts, name: 'DirectRenderer::DrawFrame ProcessForOverlays', args: { root_damage_rect: '0,0 3840x2160' } },
        { ts, name: 'DisplayScheduler::BeginFrame', args: { args: { interval_us: 16667 } } },
      );
    }
  }
  trace.collect({ value });
  assert.deepEqual(
    trace.legs(true, false, offsets).map(window => [window.direction, window.fps]),
    [
      ['held 500', 60],
      ['held 0', 60],
      ['held -500', 60],
    ],
  );
});

test('a pass whose trace cannot be read is a trace fault, flown again; a slow page is not', () => {
  assert.ok(traceFault(new Error('return: excess presentations on a 60 Hz display')));
  assert.ok(traceFault(new Error('outbound: incomplete flight window')));
  assert.ok(traceFault(new Error('Chrome dropped trace data')));
  assert.ok(!traceFault(new Error('harbour: page logged an error')));
  assert.ok(!traceFault(new Error('outbound: no native fullscreen flight')));
});

test('--routes flies only the named routes, in the configured order, skips a route this run lacks, and refuses naming none', () => {
  const routes = ['harbour', 'ridge', 'delta', 'mill'];
  assert.deepEqual(routesToFly(routes, ['--guard']), routes);
  assert.deepEqual(routesToFly(routes, ['--routes=mill,harbour']), ['harbour', 'mill']);
  const said = [];
  assert.deepEqual(
    routesToFly(routes, ['--routes=moor,delta'], line => said.push(line)),
    ['delta'],
  );
  assert.match(said[0], /moor not flown/);
  assert.throws(() => routesToFly(routes, ['--routes=moor']), /--routes names moor, none among the routes/);
});

test('smoke flight evaluates one short leg and retries a slow route once before failing', () => {
  const list = [
    { name: 'city.start.1', ts: 0 },
    { name: 'city.end.1', ts: SMOKE_LEG_MS * 1000 },
  ];
  const frames = Math.round((SMOKE_LEG_MS * 60) / 1000);
  for (let i = 0; i < frames; i++) {
    const ts = Math.round((i * 1e6) / 60);
    list.push(
      { ts, name: 'DisplayScheduler::BeginFrame', args: { args: { interval_us: 16667 } } },
      { ts, name: 'DirectRenderer::DrawFrame ProcessForOverlays', args: { root_damage_rect: '0,0 3840x2160' } },
      { ts, name: 'Display::FrameDisplayed' },
    );
  }
  const trace = flightTrace({ width: 3840, height: 2160, legMs: SMOKE_LEG_MS, directions: ['outbound'] });
  trace.collect({ value: list });
  const legs = trace.legs(true);
  assert.equal(legs.length, 1);
  assert.equal(legs[0].direction, 'outbound');
  assert.equal(legs[0].fps, 60);

  const slowPass = { legs: [{ direction: 'outbound', fps: 42, p99: 28, missed: 30 }] };
  const fastPass = { legs: [{ direction: 'outbound', fps: 60, p99: 16.7, missed: 0 }] };
  const firstFail = smokeFailures({ harbour: [slowPass], citadel: [fastPass] }, { routes: ['harbour', 'citadel'] });
  assert.deepEqual(failingRoutes(firstFail, ['harbour', 'citadel']), ['harbour']);
  assert.deepEqual(smokeFailures({ harbour: [slowPass, fastPass], citadel: [fastPass] }, { routes: ['harbour', 'citadel'] }), []);
  assert.equal(smokeFailures({ harbour: [slowPass, slowPass], citadel: [fastPass] }, { routes: ['harbour', 'citadel'] }).length, 1);

  assert.equal(budgetSeconds(['--smoke'], true), SMOKE_BUDGET_S);
  assert.equal(budgetSeconds(['--guard'], false), Infinity);
  assert.equal(budgetSeconds(['--smoke', '--budget=180'], true), 180);
  assert.throws(() => budgetSeconds(['--budget=0'], true), /positive number of seconds/);
});

// A stand-in for cpuMeter: every measurement ends on the next of `readings` (busy cores of 15); the last one stays.
const metered = readings => {
  const left = [...readings];
  return { meter: () => () => ({ busy: left.length > 1 ? left.shift() : left[0], cores: 15 }) };
};

test('busy cores are what the processors did since the last reading, whatever waits or has ended', () => {
  const core = (user, idle) => ({ times: { user, nice: 0, sys: 0, irq: 0, idle } });
  const readings = [
    [core(1000, 9000), core(5000, 5000)],
    [core(1100, 9000), core(5025, 5075)],
    [core(1100, 9100), core(5025, 5175)],
  ];
  const busy = cpuMeter(() => readings.shift());
  assert.deepEqual(busy(), { busy: 1.25, cores: 2 });
  assert.deepEqual(busy(), { busy: 0, cores: 2 });
});

test("a flight's own browser is told apart from the programs beside it", () => {
  const table = rows => () => new Map(rows.map(([pid, parent, name, seconds]) => [pid, { parent, name, seconds }]));
  const reads = [
    table([
      [10, 1, 'node', 5],
      [11, 10, 'Chrome', 1],
      [20, 1, 'mds', 100],
      [21, 1, 'idle', 9],
    ]),
    table([
      [10, 1, 'node', 6],
      [11, 10, 'Chrome', 9],
      [12, 11, 'Chrome Helper', 5],
      [20, 1, 'mds', 108],
      [21, 1, 'idle', 9],
      [22, 1, 'late', 70],
    ]),
  ];
  let ms = 0;
  const read = ownMeter({ pid: 10, read: () => reads.shift()(), now: () => ms });
  ms = 4000;
  assert.deepEqual(read(), { own: 3.5, others: 2, beside: 'mds 2.0' });
});

test("the retries of a run wait, together at most the seconds allowed, for fewer than half of the host's cores to be busy", async () => {
  let clock = 0;
  const slept = [];
  const waits = (readings, maxWaitMs) => {
    slept.length = 0;
    return quietWait({
      ...metered(readings),
      maxWaitMs,
      sleep: async ms => {
        slept.push(ms);
        clock += ms;
      },
      now: () => clock,
    });
  };
  // quiet over the first reading; half of the cores is not under half
  assert.deepEqual(await waits([4.8], 30_000)(), { busy: 4.8, cores: 15, limit: 7.5, quiet: true, waitedMs: 3000 });
  assert.deepEqual(await waits([14, 7.5, 7.4], 30_000)(), { busy: 7.4, cores: 15, limit: 7.5, quiet: true, waitedMs: 9000 });
  assert.deepEqual(slept, [3000, 3000, 3000]);
  // a host that stays busy: the last reading is cut to what is left, and the next city flies at once
  const wait = waits([14], 7000);
  assert.deepEqual(await wait(), { busy: 14, cores: 15, limit: 7.5, quiet: false, waitedMs: 7000 });
  assert.deepEqual(slept, [3000, 3000, 1000]);
  assert.deepEqual(await wait(), { waitedMs: 0 });
  assert.deepEqual(await waits([14], 0)(), { waitedMs: 0 });
  // what the first city did not use is left for the second
  const shared = waits([4, 14], 7000);
  assert.equal((await shared()).waitedMs, 3000);
  assert.equal((await shared()).waitedMs, 4000);
});

test('with nothing given the wait sleeps by setTimeout, times itself by Date.now and reads the processors', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const wait = quietWait({ maxWaitMs: 300 })();
  t.mock.timers.tick(300);
  const { waitedMs, cores, busy } = await wait;
  assert.equal(waitedMs, 300);
  assert.equal(cores, os.cpus().length);
  assert.ok(busy >= 0 && busy <= cores);
});

test('the wait is set in seconds by FLIGHT_QUIET_WAIT_S, and the lines name the busy cores', () => {
  assert.equal(QUIET_WAIT_S, 30);
  assert.equal(quietWaitSeconds({}), 30);
  assert.equal(quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '' }), 30);
  assert.equal(quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '45' }), 45);
  assert.equal(quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '0' }), 0);
  assert.throws(() => quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '-1' }), /FLIGHT_QUIET_WAIT_S a number of seconds, 0 or more/);
  assert.throws(() => quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: 'soon' }), /FLIGHT_QUIET_WAIT_S a number of seconds, 0 or more/);

  assert.equal(
    retryLine('guard', 'harbour', { busy: 3.1, cores: 15, limit: 7.5, quiet: true, waitedMs: 6000 }),
    'guard: harbour waited 6 s for fewer than 7.5 busy cores: flown once more with 3.1 of 15 busy',
  );
  assert.equal(
    retryLine('guard', 'harbour', { busy: 12.4, cores: 15, limit: 7.5, quiet: false, waitedMs: 30_000 }),
    'guard: harbour waited 30 s for fewer than 7.5 busy cores, and gave up: flown once more with 12.4 of 15 busy',
  );
  assert.equal(retryLine('smoke', 'harbour', { waitedMs: 0 }), 'smoke: harbour flown once more at once: no wait for a quiet host is left');

  const flight = busy => ({ host: { busy, cores: 15 } });
  const flights = {
    candidate: { harbour: [flight(14.9), flight(6.2)], citadel: [flight(13)] },
    reference: { harbour: [flight(5.1), flight(5.3)] },
  };
  assert.equal(describeFlightHosts(['harbour'], flights), 'busy cores in each flight: harbour lane 14.9, 6.2 / main 5.1, 5.3 of 15');
  assert.equal(
    describeFlightHosts(['harbour', 'citadel'], { candidate: flights.candidate }),
    'busy cores in each flight: harbour 14.9, 6.2; citadel 13.0 of 15',
  );
  flights.candidate.harbour[0].host.card = { mhz: 1182, most: 1620, heat: 1 };
  flights.reference.harbour[1].host.card = { mhz: 1240, most: 1620, heat: 2 };
  assert.match(describeFlightHosts(['harbour'], flights), / of 15; GPU harbour lane 1182, \? \/ main \?, 1240 of 1620 MHz, heat 2$/);
});

// A stand-in world for runCityFlights: no browser and no flight. Each flight shows the next frame rate of `presented`, its
// trace events reach the tool as Chrome's would.
function standInWorld(presented, out, { still = async () => {}, told = [], broken = '' } = {}) {
  let flight = 0,
    events = [],
    collect,
    complete;
  const leg = (direction, startUs, legMs, fps) => {
    const frames = Math.round((legMs * fps) / 1000);
    const list = [
      { name: `city.start.${direction}`, ts: startUs },
      { name: `city.end.${direction}`, ts: startUs + legMs * 1000 },
    ];
    for (let i = 0; i < frames; i++) {
      const ts = startUs + Math.round((i * legMs * 1000) / frames);
      list.push(
        { ts, name: 'DisplayScheduler::BeginFrame', args: { args: { interval_us: 16667 } } },
        { ts, name: 'DirectRenderer::DrawFrame ProcessForOverlays', args: { root_damage_rect: '0,0 3840x2160' } },
        { ts, name: 'Display::FrameDisplayed' },
      );
    }
    return list;
  };
  const session = {
    on(event, listener) {
      if (event === 'Tracing.dataCollected') collect = listener;
    },
    once(event, listener) {
      if (event === 'Tracing.tracingComplete') complete = listener;
    },
    async send(method) {
      if (method === 'Tracing.end') {
        collect({ value: events });
        complete({ dataLossOccurred: false });
      }
      return method === 'Browser.getWindowForTarget' ? { windowId: 1 } : undefined;
    },
  };
  const page = {
    locator: () => ({ waitFor: async () => {}, click: async () => {} }),
    context: () => ({ newCDPSession: () => session }),
    waitForTimeout: async () => {},
    evaluateHandle: async () => ({}),
    // the other evaluations stop and start its frames, and read its error count
    async evaluate(fn, settings) {
      if (fn.name === 'parkFrames') told.push(`${settings ? 'still' : 'draws'} ${this.at}`);
      if (fn !== executeFlight) return 0;
      told.push(`flies ${this.at}`);
      assert.ok(flight < presented.length, 'more flights than the script holds');
      const fps = presented[flight++];
      events = settings.directions.flatMap((direction, i) => leg(direction, i * 13e6, settings.legMs, fps));
      return { quality: 'high', resolution: [3840, 2160], centre: settings.centre };
    },
    screenshot: still,
    async close() {
      told.push(`ends ${this.at}`);
    },
  };
  const browser = { version: () => 'stand-in', newPage: async () => ({ ...page }), close: async () => {} };
  return {
    driver: {
      GPU: { args: [] },
      shell: 'shell',
      chromium: { launch: async () => browser, executablePath: () => 'chrome' },
      BASE: 'http://lane.test/',
      OUT: out,
      contract: 'WORLD',
      applyStorage: async () => {},
      async enter(at, address) {
        const url = new URL(address);
        at.at = `${url.hostname.split('.')[0]} ${url.searchParams.get('r').split('/').at(-1)}`;
        told.push(`loads ${at.at}`);
        await new Promise(setImmediate);
        if (at.at === broken) throw new Error(`${broken} did not load`);
        told.push(`up ${at.at}`);
      },
      printLog: async () => {},
    },
  };
}

// Runs the real tool over a stand-in world with `quietWait` seconds of wait allowed, on a clock that moves only when the
// tool sleeps (nothing in a stand-in run takes time but its sleeps). Keeps what it said, the error it threw, what it slept
// and where the clock stood at the end, and the readings of the host the tool never took. `busy` holds the host's busy cores, of
// 15, in the order the tool reads them: over each flight, and over each poll of a retry's wait.
async function flown(presented, busy, argv, quietWait = '0.3', more = {}) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'flight-guard-test-'));
  const world = standInWorld(presented, out, more);
  const unread = [...busy];
  const lines = [],
    sleeps = [],
    clock = { ms: 0 };
  const sleep = async ms => {
    sleeps.push(ms);
    clock.ms += ms;
  };
  const log = console.log,
    env = process.env.FLIGHT_QUIET_WAIT_S;
  console.log = line => lines.push(line);
  process.env.FLIGHT_QUIET_WAIT_S = quietWait;
  let error;
  try {
    await runCityFlights(world.driver, {
      routes: ['harbour'],
      centres: { harbour: [10, 20] },
      argv,
      sleep,
      now: () => clock.ms,
      card: () => async () => null,
      own: () => () => ({}),
      meter: () => () => {
        assert.ok(unread.length, 'the host was read more often than the script holds');
        return { busy: unread.shift(), cores: 15 };
      },
      ...more,
    });
  } catch (err) {
    error = err;
  } finally {
    console.log = log;
    if (env === undefined) delete process.env.FLIGHT_QUIET_WAIT_S;
    else process.env.FLIGHT_QUIET_WAIT_S = env;
    fs.rmSync(out, { recursive: true, force: true });
  }
  return { lines, error, ranMs: clock.ms, sleeps, unread };
}

const SLOW = 'smoke: harbour slow on try 1: each flown once more alone before failing (busy cores in each flight: harbour 14.9 of 15)';

test('a slow smoke leg is flown once more after a wait for the host, and passes on a host that fell quiet', async () => {
  const { lines, error, ranMs, sleeps, unread } = await flown([42, 60], [14.9, 6.8, 7], ['--smoke']);
  assert.equal(error, undefined);
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  // one poll, cut to the whole wait allowed (0.3 s)
  assert.deepEqual(sleeps, [300], 'what the retry slept');
  assert.equal(ranMs, 300, 'the run waited exactly the sleep allowed before the retry flew');
  assert.deepEqual(
    lines.filter(line => /^(smoke: harbour|harbour outbound)/.test(line)),
    [
      'harbour outbound: 42.0 presented FPS, 23.8 ms p99, 90 missed 60 Hz refreshes',
      SLOW,
      'smoke: harbour waited 0 s for fewer than 7.5 busy cores: flown once more with 6.8 of 15 busy',
      'harbour outbound: 60.0 presented FPS, 16.7 ms p99, 0 missed 60 Hz refreshes',
    ],
  );
  assert.deepEqual(lines.slice(-2), [
    'smoke: all 1 short flight leg(s) passed',
    'smoke: 2 flights, 0 s until their pages were up, 0 s in the air',
  ]);
});

test('a slow smoke leg that stays slow fails with the busy cores of each flight in its message', async () => {
  const { lines, error, sleeps, unread } = await flown([42, 36], [14.9, 12.4, 13.1], ['--smoke']);
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  assert.deepEqual(sleeps, [300], 'what the retry slept');
  assert.equal(
    error?.message,
    'harbour outbound: below 55 presented FPS (42.0, 36.0)\nsmoke: busy cores in each flight: harbour 14.9, 13.1 of 15',
  );
  assert.ok(lines.includes(SLOW));
  assert.ok(lines.includes('smoke: harbour waited 0 s for fewer than 7.5 busy cores, and gave up: flown once more with 12.4 of 15 busy'));
});

test('flights in a row load their pages side by side and fly one by one, the page not flying standing still', async () => {
  const run = (presented, more) =>
    flown(presented, Array(presented.length).fill(9), ['--smoke', 'http://main.test/'], '0', { sharedFloor: 'the M5', ...more });
  const told = [];
  const holdLanes = async () => (told.push('lanes held'), () => told.push('lanes go'));
  // the lane is behind main in the first pair, so a second is flown; the time is short from the first slow flight on
  const { error, lines } = await run([50, 52, 60, 60], { told, holdLanes });
  assert.equal(error, undefined);
  assert.deepEqual(told, [
    ...['loads lane harbour', 'up lane harbour', 'still lane harbour'],
    ...['draws lane harbour', 'flies lane harbour', 'ends lane harbour'],
    ...['lanes held', 'loads main harbour', 'up main harbour', 'still main harbour', 'lanes go'],
    ...['draws main harbour', 'flies main harbour', 'ends main harbour'],
    ...['lanes held', 'loads main harbour', 'loads lane harbour'],
    ...['up main harbour', 'still main harbour', 'up lane harbour', 'still lane harbour', 'lanes go'],
    ...['draws main harbour', 'flies main harbour', 'still main harbour'],
    ...['draws lane harbour', 'flies lane harbour'],
    ...['ends main harbour', 'ends lane harbour'],
  ]);
  assert.ok(lines.includes('smoke: 4 flights, 3 s until their pages were up, 0 s in the air'), 'the lanes’ runs go on between two holds');

  const cities = [];
  const three = await flown([60, 60, 60], [9, 9, 9], ['--smoke', 'http://main.test/'], '0', {
    routes: ['harbour', 'market', 'temple'],
    centres: {},
    told: cities,
  });
  assert.equal(three.error, undefined);
  assert.deepEqual(
    cities.filter(line => /^(loads|flies)/.test(line)),
    ['loads lane harbour', 'loads lane market', 'flies lane harbour', 'flies lane market', 'loads lane temple', 'flies lane temple'],
  );

  const lost = [];
  const fell = await flown([], [], ['--smoke', 'http://main.test/'], '0', {
    routes: ['harbour', 'market'],
    centres: {},
    told: lost,
    broken: 'lane market',
  });
  assert.equal(fell.error?.message, 'lane market did not load');
  assert.deepEqual(lost.filter(line => line.startsWith('ends')).sort(), ['ends lane harbour', 'ends lane market']);
});

test('a page that stands still draws none of its frames and loses none', () => {
  const { parkFrames } = require('./flight-guard.cjs');
  const asked = [],
    styles = new Set();
  const createElement = () => ({ remove: () => {} });
  const appendChild = style => (styles.add(style), Object.assign(style, { remove: () => styles.delete(style) }));
  globalThis.document = { createElement, head: { appendChild } };
  globalThis.window = { requestAnimationFrame: callback => asked.push(callback) };
  try {
    parkFrames(true);
    parkFrames(true);
    window.requestAnimationFrame('a frame');
    assert.deepEqual(asked, []);
    assert.match([...styles].map(style => style.textContent).join(), /animation-play-state: paused !important/);
    parkFrames(false);
    parkFrames(false);
    window.requestAnimationFrame('the next');
    assert.deepEqual(asked, ['a frame', 'the next']);
    assert.equal(styles.size, 0);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});

test('with no wait allowed a retry flies at once', async () => {
  const { lines, error, ranMs, sleeps, unread } = await flown([42, 36], [14.9, 13.1], ['--smoke'], '0');
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  assert.deepEqual(sleeps, [], 'nothing was slept');
  assert.equal(ranMs, 0, 'the run waited nothing');
  assert.ok(error);
  assert.ok(lines.includes('smoke: harbour flown once more at once: no wait for a quiet host is left'));
});

test('a smoke run beside a reference flies it for a slow route only, by turns, and fails it on three pairs only', async () => {
  const beside = (presented, argv = [], more = {}) =>
    flown(
      presented,
      Array(presented.length).fill(9),
      ['--smoke', '--missed-slack=10', '--p99-slack-ms=4', ...argv, 'http://main.test/'],
      '0',
      { sharedFloor: 'the M5', ...more },
    );
  const alone = await beside([60]);
  assert.equal(alone.error, undefined);
  assert.equal(alone.lines.at(-2), 'smoke: all 1 short flight leg(s) passed');
  // lane, main: slow on both, and the lane is not behind
  const both = await beside([50, 48]);
  assert.equal(both.error, undefined);
  assert.ok(
    both.lines.includes('smoke: harbour slow on try 1 (busy cores in each flight: harbour 9.0 of 15): by turns beside http://main.test/'),
  );
  assert.ok(
    both.lines.includes('smoke: warning: harbour outbound: no slower than main, both builds under 55 on the M5: lane 50.0 / main 48.0'),
  );
  assert.match(both.lines.at(-2), /^smoke: harbour flown beside the reference: nothing slower than it \(busy cores in each flight: /);
  // lane, main, main, lane: behind on the first pair, and at the floor on the second
  assert.equal((await beside([42, 60, 59, 58])).error, undefined);
  const slower = await beside([48, 60, 59, 47, 48, 60]);
  assert.match(slower.error?.message, /below 55 presented FPS \(lane 48\.0, 47\.0, 48\.0 \/ main 60\.0, 59\.0, 60\.0\)/);
  assert.ok(slower.lines.includes('smoke: harbour fails on 2 pairs: flown again, 3 settle it'));
  // lane, main, main, lane, lane, main: two pairs would fail it, and the third shows that the lane is no slower
  assert.equal((await beside([48, 53, 52.5, 51, 54, 52])).error, undefined);
  // main is slow too: that is judged on the four flights where they do not fail it
  assert.equal((await beside([51, 54, 52, 53])).error, undefined);
  assert.match((await beside([48, 53, 53, 48, 48, 53])).error?.message, /5\.0 FPS slower than main, more than the flights' 2\.0/);

  // two slow routes in one go, the lane first over each, then main over each, then the second pairs
  const two = { routes: ['harbour', 'cove'], centres: { harbour: [10, 20], cove: [30, 40] } };
  const order = (lines, all = lines.filter(line => /presented FPS/.test(line))) => all.map(line => line.split(' ')[0][0]).join('');
  const pair = await beside([52, 54, 54, 53, 52, 54], [], two);
  assert.equal(pair.error, undefined);
  assert.equal(order(pair.lines), 'hchchh', 'cove was not behind on its first pair');
  // time for one second pair: the route that would fail has it, not the one before it that is only a little behind
  let ticks = 0;
  const doubt = await beside([52, 48, 52.5, 53, 53, 53], ['--budget=90'], { ...two, now: () => (ticks += 30000) });
  assert.equal(doubt.error, undefined);
  assert.equal(order(doubt.lines), 'hchccc');
  // no time for a second pair: each has its first, and only the one that fails on that is flown on
  let ms = 0;
  const now = () => (ms += 30000);
  const cut = await beside([52, 54, 54, 55.5, 55.5, 54, 54, 55.5], ['--budget=60'], { ...two, now });
  assert.equal(order(cut.lines), 'hchccccc');
  assert.ok(cut.lines.includes('smoke: cove,harbour judged on one pair: a second would end after the 60 s these flights have'));
  assert.match(cut.error?.message, /^cove outbound: below 55 presented FPS \(lane 54\.0, 54\.0, 54\.0 \/ main 55\.\d, 55\.\d, 55\.\d\)/);
  // the one pair flown failed its FPS: the second is flown past the time, and settles it at one clock
  const clocks = (...mhz) => ({
    now: () => (ms += 30000),
    card: () => async () => ({ mhz: mhz.shift(), most: 1620, share: 0.97, heat: 2 }),
  });
  const unlike = await beside([42, 54, 54, 54], ['--budget=60'], clocks(1060, 1200, 1200, 1200));
  assert.equal(unlike.error, undefined);
  assert.equal(order(unlike.lines), 'hhhh');
  assert.ok(unlike.lines.some(line => /^smoke: harbour outbound: at 1200 MHz: FPS lane 47\.5, 54\.0 \/ main 54\.0, 54\.0; /.test(line)));
  const alike = await beside([42, 54, 54, 42, 42, 54], ['--budget=60'], clocks(1190, 1200, 1200, 1200, 1200, 1200));
  assert.match(alike.error?.message, /12\.0 FPS slower than main, more than the flights' 2\.0/);
  const without = await beside([42], [], { referenceRoutes: async () => ['cove'] });
  assert.match(without.error?.message, /harbour: slow, and the reference has no such route/);
});

test('a pair with much more other work beside one of its flights does not count, and a slower lane fails all the same', async () => {
  const beside = (presented, others, argv = [], more = {}) =>
    flown(
      presented,
      Array(presented.length).fill(9),
      ['--smoke', '--missed-slack=10', '--p99-slack-ms=4', ...argv, 'http://main.test/'],
      '0',
      {
        sharedFloor: 'the M5',
        own: () => () => ({ own: 2, others: others.shift(), beside: 'Chrome' }),
        ...more,
      },
    );
  const again = lines => lines.filter(line => /does not count/.test(line));
  // lane, main; the pair flown again in its place: lane, main
  const crowded = await beside([41, 50, 50, 50], [5.8, 1.2, 1.1, 1.5]);
  assert.equal(crowded.error, undefined);
  assert.deepEqual(again(crowded.lines), [
    "smoke: harbour: a pair of flights does not count, other work kept 5.8 cores busy beside the lane's and 1.2 beside main's: flown again",
  ]);
  assert.ok(
    crowded.lines.some(line => /^smoke: harbour outbound: FPS lane 50\.0 \/ main 50\.0; /.test(line)),
    'the first pair is not judged',
  );
  // main's was the crowded one: that hides no slower lane
  const hidden = await beside([44, 44, 44, 50, 50, 44, 44, 50], [1, 6, 1, 1, 1, 1, 1, 1]);
  assert.equal(again(hidden.lines).length, 1);
  assert.match(hidden.error?.message, /6\.0 FPS slower than main.*\(lane 44\.0, 44\.0, 44\.0 \/ main 50\.0, 50\.0, 50\.0\)/);
  // a slower lane beside which others worked first is slower in the three pairs that count too
  const slower = await beside([41, 50, 44, 50, 50, 44, 44, 50], [6, 1, 1, 1, 1, 1, 1, 1]);
  assert.match(slower.error?.message, /\(lane 44\.0, 44\.0, 44\.0 \/ main 50\.0, 50\.0, 50\.0\)/);
  // a Mac that never falls even is not flown on for ever: two such pairs go, the rest are judged
  const never = await beside([44, 50, 44, 50, 44, 50, 50, 44, 44, 50], [6, 1, 6, 1, 6, 1, 1, 6, 6, 1]);
  assert.equal(again(never.lines).length, 2);
  assert.match(never.error?.message, /6\.0 FPS slower than main/);
  // past the time a failure is still flown again, and a pass stands
  let ms = 0;
  const late = { now: () => (ms += 60000) };
  assert.equal((await beside([41, 50, 50, 50], [6, 1, 1, 1], ['--budget=60'], late)).error, undefined);
  assert.equal(again((await beside([50, 50], [6, 1], ['--budget=60'], late)).lines).length, 0);
});

test('the flights of a run that was stopped are not flown again over the same two pages, and a verdict forgets them', async t => {
  const keepIn = fs.mkdtempSync(path.join(os.tmpdir(), 'flights-kept-'));
  t.after(() => fs.rmSync(keepIn, { recursive: true, force: true }));
  const pages = { 'http://lane.test/': 'lane', 'http://main.test/': 'main' };
  const beside = (presented, argv = []) =>
    flown(
      presented,
      Array(presented.length).fill(9),
      ['--smoke', '--missed-slack=10', '--p99-slack-ms=4', ...argv, 'http://main.test/'],
      '0',
      {
        sharedFloor: 'the M5',
        routes: ['harbour', 'cove'],
        centres: { harbour: [10, 20], cove: [30, 40] },
        keepIn,
        pageOf: async url => pages[url],
      },
    );
  // a stand-in world out of flights is a run that is stopped: harbour is slow, cove is not, main flew once, and the second pair half
  assert.match((await beside([48, 60, 60, 59])).error?.message, /more flights than the script holds/);
  const rest = await beside([59, 47, 48, 60]);
  assert.ok(rest.lines.includes('smoke: flown before a stop, and not again: harbour 1 + 1, cove 1 + 0'), rest.lines.join('\n'));
  assert.match(rest.error?.message, /below 55 presented FPS \(lane 48\.0, 47\.0, 48\.0 \/ main 60\.0, 59\.0, 60\.0\)/);
  assert.deepEqual(fs.readdirSync(keepIn), [], 'the same page has new flights after a verdict');
  // another page of main's: nothing of the old pairs counts
  await beside([48, 60, 60]);
  pages['http://main.test/'] = 'a newer main';
  assert.equal((await beside([60, 60])).error, undefined);
  assert.equal(fs.readdirSync(keepIn).length, 1, 'what was kept beside the older main goes after a day');
});

test('a page is named by its document and by the scripts it names', async t => {
  const files = {
    '/page/':
      '<script src="https://elsewhere.test/x.js"></script><script>new Worker("./app/worker.js")</script><script src="./app/main.js"></script>',
    '/page/app/main.js': 'import "engine-1"',
    '/page/app/worker.js': 'import "jobs-1"',
  };
  const server = http.createServer(({ url }, answer) => answer.writeHead(files[url] ? 200 : 404).end(files[url]));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/page/`,
    names = [await pageOf(url)];
  assert.equal(await pageOf(url), names[0]);
  for (const script of ['main', 'worker']) {
    files[`/page/app/${script}.js`] += ' // built anew';
    names.push(await pageOf(url));
  }
  assert.equal(new Set(names).size, 3);
  delete files['/page/'];
  await assert.rejects(pageOf(url), /page\/ answered 404/);
});

test('a flight that fails leaves no reader of the graphics card, which would keep the run alive', async () => {
  let reading = 0;
  const card = () => {
    reading++;
    return async () => void reading--;
  };
  const { error } = await flown([], [9, 9], ['--smoke'], '0.3', { card });
  assert.match(error?.message, /more flights than the script holds/);
  assert.equal(reading, 0);
});

test('in a hush a flight waits a moment for the rest of the host, and what was held goes on after its still', async () => {
  let held = 0;
  const stills = [];
  const still = async () => void stills.push(held);
  const holdOthers = async () => {
    held++;
    return () => ({ processes: 3 - held--, seconds: 6.8 });
  };
  const { lines, error, sleeps } = await flown([42, 60], [9, 9, 4, 14.9, 4, 6.8], ['--smoke'], '30', { holdOthers, still });
  assert.equal(error, undefined);
  assert.equal(held, 0);
  assert.deepEqual(stills, [1, 1], 'a still was taken beside the others as they went on, or none was');
  assert.deepEqual(sleeps, [500, 500, 500, 500]);
  assert.ok(lines.includes('smoke: harbour flown once more'));
  assert.ok(lines.includes('harbour: 2 processes of other runs held for 6.8 s while it flew'));
});

test('a guard flies a failed route once more on both builds after the wait, naming the busy cores of each flight', async () => {
  // flights: main, lane, then the retry's lane and main; the host is busy from the lane's first flight on
  const { lines, error, sleeps, unread } = await flown(
    [60, 42, 60, 60],
    [5.1, 14.9, 12.4, 12.6, 12.9],
    ['--guard', '--chrome', 'http://main.test/'],
  );
  assert.equal(error, undefined);
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  assert.deepEqual(sleeps, [300], 'what the retry slept');
  assert.deepEqual(
    lines.filter(line => line.startsWith('guard:') && !/: FPS /.test(line)),
    [
      'guard: reference harbour http://main.test/',
      'guard: candidate harbour http://lane.test/',
      'guard: harbour failed a leg: each flown once more alone before the guard judges (busy cores in each flight: harbour lane 14.9 / main 5.1 of 15)',
      'guard: harbour waited 0 s for fewer than 7.5 busy cores, and gave up: flown once more with 12.4 of 15 busy',
      'guard: candidate harbour pass 2 of 2 http://lane.test/',
      'guard: reference harbour pass 2 of 2 http://main.test/',
      'guard: all 2 flight legs passed',
    ],
  );
});
