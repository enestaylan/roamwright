// The reading of a flight's trace and the judging of two builds over it (flight-guard.cjs), on traces made here: the legs that count,
// the presentations inside them, and what makes a leg or a build fail.
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const flights = require('./flight-guard.cjs');
const { summarizeProfile } = require('./flight-profile.cjs');
const { flightTrace } = flights;

const compareFlights = (reference, candidate) =>
  flights.compareFlights(reference, candidate, {
    routes: ['harbour', 'market'],
    gpuPattern: /\bApple M1 Max\b/,
    gpuLabel: 'expected the M1 Max GPU',
  });

function events(damageRect = '0,0 3840x2160') {
  const events = [];
  for (const direction of [1, -1]) {
    const start = direction === 1 ? 0 : 13e6;
    events.push({ name: 'city.start.' + direction, ts: start }, { name: 'city.end.' + direction, ts: start + 12e6 });
    for (let i = 0; i < 720; i++) {
      const ts = start + Math.round((i * 1e6) / 60);
      events.push(
        { ts, name: 'DisplayScheduler::BeginFrame', args: { args: { interval_us: 16667 } } },
        { ts, name: 'DirectRenderer::DrawFrame ProcessForOverlays', args: { root_damage_rect: damageRect } },
        { ts, name: 'Display::FrameDisplayed' },
      );
    }
  }
  return events;
}

function legs(events) {
  const trace = flightTrace();
  trace.collect({ value: events });
  return trace.legs(true);
}

test('UHD flights require fullscreen 3840 × 2160 presentations on each leg', () => {
  const capture = rect => {
    const trace = flightTrace();
    trace.collect({ value: events(rect) });
    return trace.legs(true);
  };
  assert.equal(capture('0,0 3840x2160').length, 2);
  assert.throws(() => capture('0,0 3456x2234'), /no native fullscreen flight/);
});

test('only presentations inside each marked window count, including at its opening boundary', () => {
  const trace = events().filter(e => e.name !== 'Display::FrameDisplayed' || e.ts < 13e6 || e.ts % 100000 !== 0);
  trace.push({ name: 'Display::FrameDisplayed', ts: 12e6 });
  const [out, back] = legs(trace.reverse());
  assert.deepEqual(out, { direction: 'outbound', fps: 60, p99: 16.667, missed: 0 });
  assert.deepEqual(back, { direction: 'return', fps: 50, p99: 33.334, missed: 120 });
});

test('profiling timestamps use the start mark of their own leg', () => {
  const trace = flightTrace();
  trace.collect({ value: events().reverse() });
  const expected = Array.from({ length: 720 }, (_, i) => Math.round((i * 1e6) / 60) / 1000);
  for (const leg of trace.legs(true, true)) assert.deepEqual(leg.presentedMs, expected);
  for (const leg of trace.legs(true)) assert.equal(leg.presentedMs, undefined);
});

test('profile counts long display gaps and records which contain a slow workload sample', () => {
  const frame = { calls: 1, triangles: 10, installed: 0, shadowTris: 3, reflectionTris: 0 };
  const frames = [
    { ...frame, atMs: 10, scriptMs: 20, streamMs: 17 },
    { ...frame, atMs: 32, scriptMs: 18, streamMs: 1 },
    { ...frame, atMs: 52, scriptMs: 2, streamMs: 0 },
  ];
  const gpu = [
    { atMs: 31, ms: 18 },
    { atMs: 49, ms: 12 },
  ];
  const report = summarizeProfile({ frames, gpu }, [0, 16, 49, 82]);
  assert.deepEqual(report.presentationGaps, {
    count: 2,
    overBudgetScript: 1,
    overBudgetQuarter: 0,
    sampledGpu: 2,
    overBudgetGpu: 1,
  });
  assert.deepEqual(report.scriptMsPerFrame, { n: 3, median: 18, p99: 20 });
});

test('truncated, overlapping, non-native or wrong-cadence legs cannot count as a successful trace', () => {
  const source = events();
  for (const trace of [
    source.slice(1),
    [...source, source[0]],
    source.map(e => (e.name === 'city.end.1' ? { ...e, ts: 100 } : e)),
    source.map(e => (e.ts >= 13e6 ? { ...e, ts: e.ts - 2e6 } : e)),
    source.filter(e => e.ts < 13e6 || e.name !== 'Display::FrameDisplayed'),
    source.filter(e => e.ts <= 13e6 || e.name !== 'DirectRenderer::DrawFrame ProcessForOverlays'),
    source.filter(e => e.ts < 13e6 || e.name !== 'DisplayScheduler::BeginFrame'),
    [
      ...source.filter(e => e.ts >= 13e6 || e.name !== 'Display::FrameDisplayed'),
      ...Array.from({ length: 726 }, (_, i) => ({ name: 'Display::FrameDisplayed', ts: Math.round((i * 12e6) / 726) })),
    ],
    source.map(e => (e.ts >= 13e6 && e.args?.root_damage_rect ? { ...e, args: { root_damage_rect: '0,0 800x600' } } : e)),
    source.map(e => (e.args?.args ? { ...e, args: { args: { interval_us: 8333 } } } : e)),
    [...source, { name: 'Display::FrameDisplayed', ts: NaN }],
    [...source, { name: 'Display::FrameDisplayed', ts: 13e6 }],
  ])
    assert.throws(() => legs(trace));
});

test('sub-10 ms doubled presentation pairs count once while jittered 60 Hz refreshes stay distinct', () => {
  const source = events();
  const withPairs = [...source];
  for (const base of [0, 13e6]) {
    for (let k = 0; k < 30; k++) {
      withPairs.push({ name: 'Display::FrameDisplayed', ts: base + Math.round((k * 20 * 1e6) / 60) + 2500 + (k % 5) * 1000 });
    }
  }
  assert.deepEqual(legs(withPairs), legs(source));

  // Alternating 23.5 ms / 9.8 ms jittered 60 Hz refreshes sum to 33.3 ms (two real refreshes) and must keep 60 FPS.
  const jittered = source.map(e => {
    if (e.name !== 'Display::FrameDisplayed') return e;
    const base = e.ts >= 13e6 ? 13e6 : 0;
    const idx = Math.round(((e.ts - base) * 60) / 1e6);
    return idx % 2 === 1 ? { ...e, ts: e.ts + 6800 } : e;
  });
  const [out, back] = legs(jittered);
  assert.equal(out.fps, 60);
  assert.equal(back.fps, 60);
  assert.equal(out.missed, 0);
  assert.equal(back.missed, 0);
});

function build() {
  return Object.fromEntries(
    ['harbour', 'market'].map((city, i) => [
      city,
      {
        centre: [10, 10 + i],
        gpu: 'ANGLE Metal Renderer: Apple M1 Max',
        legs: legs(events()),
      },
    ]),
  );
}

test('both builds must contain four valid legs over matching routes on the M1', () => {
  for (const corrupt of [
    r => delete r.harbour,
    r => r.market.legs.pop(),
    r => r.harbour.legs.reverse(),
    r => r.harbour.centre[1]++,
    r => (r.market.gpu = 'Apple M5 Pro'),
    r => (r.market.legs[0].p99 = null),
    r => (r.harbour.legs[1].fps = NaN),
    r => (r.market.legs[1].missed = -1),
    r => (r.market.legs[1].missed = '0'),
    r => (r.market.legs[1].p99 = Infinity),
  ]) {
    const bad = build(),
      good = build();
    corrupt(bad);
    assert.throws(() => compareFlights(good, bad));
    assert.throws(() => compareFlights(bad, good));
  }
});

test('each leg enforces the absolute floor and each relative limit, with unrounded measurements', () => {
  for (const city of ['harbour', 'market'])
    for (let i = 0; i < 2; i++) {
      const baseline = build(),
        current = build();
      const before = baseline[city].legs[i],
        now = current[city].legs[i];
      before.fps = now.fps = 55;
      before.p99 = 20;
      now.p99 = 22.4;
      before.missed = 10;
      now.missed = 12;
      assert.deepEqual(compareFlights(baseline, current), []);
      now.fps = 54.999;
      now.p99 += 0.001;
      now.missed++;
      assert.equal(compareFlights(baseline, current).length, 3);
      now.fps = 53;
      before.fps = 60;
      assert.match(compareFlights(baseline, current).join(' '), /FPS fell/);
    }
});
