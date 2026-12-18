'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { stringifyYaml } = require('./yaml.cjs');
const {
  QUIET_WAIT_S,
  SMOKE_BUDGET_S,
  SMOKE_LEG_MS,
  budgetSeconds,
  collapseDoubledPresentations,
  compareFlights,
  describeFlightLoads,
  failingRoutes,
  flightTrace,
  quietWaitSeconds,
  retryLine,
  routesToFly,
  runCityFlights,
  smokeFailures,
  traceFault,
  waitForQuietHost,
} = require('./flight-guard.cjs');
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
  const trace = flightTrace(3840, 2160);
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
  const trace = flightTrace(3840, 2160);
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
  assert.deepEqual(warnings, [`citadel ${legs[0].direction}: both builds under 55 on the M5: lane 51.0 / main 50.0`]);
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
    'harbour outbound: both builds under 55 on the M5: lane 54.0, 53.0 / main 54.0, 57.0',
    'harbour return: both builds under 55 on the M5: lane 54.0, 53.0 / main 54.0, 57.0',
  ]);
  // ...and the lane under it on one pass only is not under it
  assert.deepEqual(judge([pass(58, 17, 1), pass(57, 17, 1)], [pass(54, 17, 1), pass(57, 17, 1)], { sharedFloor: 'the M5' }), []);

  // every pass is checked whole and over the same route
  assert.throws(() => judge(steady, [pass(60, 17, 1), { ...pass(60, 17, 1), centre: [11, 20] }]), /different flight routes/);
  assert.throws(() => judge(steady, [pass(60, 17, 1), { ...pass(60, 17, 1), legs: [] }]), /expected both legs/);
  assert.throws(() => judge([], [pass(60, 17, 1)]), /Missing flight over harbour/);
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
  assert.ok(!traceFault(new Error('darujhistan: page logged an error')));
  assert.ok(!traceFault(new Error('outbound: no native fullscreen flight')));
});

test('--routes flies only the named routes, in the configured order, skips a route this run lacks, and refuses naming none', () => {
  const routes = ['darujhistan', 'hissar', 'aren', 'capustan'];
  assert.deepEqual(routesToFly(routes, ['--guard']), routes);
  assert.deepEqual(routesToFly(routes, ['--routes=capustan,darujhistan']), ['darujhistan', 'capustan']);
  const said = [];
  assert.deepEqual(
    routesToFly(routes, ['--routes=pale,aren'], line => said.push(line)),
    ['aren'],
  );
  assert.match(said[0], /pale not flown/);
  assert.throws(() => routesToFly(routes, ['--routes=pale']), /--routes names pale, none among the routes/);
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

test("a slow leg's retry waits, bounded, for the host's one-minute load to fall under half its cores", async () => {
  // A stand-in reader hands out its readings in turn and keeps the last; a stand-in clock moves only when slept.
  const reader = readings => {
    const left = [...readings];
    return () => {
      const [load, cores] = left.length > 1 ? left.shift() : left[0];
      return { load, cores };
    };
  };
  let clock = 0;
  const slept = [];
  const sleep = async ms => {
    slept.push(ms);
    clock += ms;
  };
  const wait = (read, maxWaitMs) => waitForQuietHost({ read, maxWaitMs, sleep, now: () => clock });

  // quiet at once (2.4 under half of 10 cores): read once, nothing slept
  clock = 0;
  assert.deepEqual(await wait(reader([[2.4, 10]]), 120_000), { load: 2.4, cores: 10, limit: 5, quiet: true, waitedMs: 0 });
  assert.deepEqual(slept, []);
  // loaded on 15 cores and quiet at the third reading: two polls of five seconds
  clock = 0;
  assert.deepEqual(
    await wait(
      reader([
        [17.9, 15],
        [12, 15],
        [7.4, 15],
      ]),
      120_000,
    ),
    {
      load: 7.4,
      cores: 15,
      limit: 7.5,
      quiet: true,
      waitedMs: 10_000,
    },
  );
  assert.deepEqual(slept.slice(-2), [5000, 5000]);
  // exactly half the cores is not under it
  clock = 0;
  assert.deepEqual(
    await wait(
      reader([
        [5, 10],
        [5, 10],
        [4.9, 10],
      ]),
      120_000,
    ),
    {
      load: 4.9,
      cores: 10,
      limit: 5,
      quiet: true,
      waitedMs: 10_000,
    },
  );
  // a host that stays loaded: the wait ends at its bound and the retry flies on a host still loaded
  clock = 0;
  assert.deepEqual(await wait(reader([[44, 15]]), 20_000), { load: 44, cores: 15, limit: 7.5, quiet: false, waitedMs: 20_000 });
  // the last poll is cut to what is left of the bound
  clock = 0;
  assert.deepEqual(await wait(reader([[44, 15]]), 12_000), { load: 44, cores: 15, limit: 7.5, quiet: false, waitedMs: 12_000 });
  assert.deepEqual(slept.slice(-3), [5000, 5000, 2000]);
  // no wait allowed: read once, flown at once
  clock = 0;
  assert.deepEqual(await wait(reader([[44, 15]]), 0), { load: 44, cores: 15, limit: 7.5, quiet: false, waitedMs: 0 });
});

test("with nothing given the wait sleeps by setTimeout and times itself by Date.now: the bound is reached in one timer's turn", async t => {
  // The wait's own defaults are run together: Node's mock timers stand in for the timer and the wall clock, so neither a
  // real timer's lateness nor a loaded Mac is in what is read.
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  // a stand-in reader that counts its readings
  const reader = readings => {
    const left = [...readings];
    let count = 0;
    return {
      read: () => {
        count++;
        const [load, cores] = left.length > 1 ? left.shift() : left[0];
        return { load, cores };
      },
      count: () => count,
    };
  };
  // loaded, then quiet at the reading after the sleep: one sleep of the whole bound, two readings in the wait
  const fallsQuiet = reader([
    [17.9, 15],
    [6.8, 15],
  ]);
  const quiet = waitForQuietHost({ read: fallsQuiet.read, maxWaitMs: 300 });
  t.mock.timers.tick(300);
  assert.deepEqual(await quiet, { load: 6.8, cores: 15, limit: 7.5, quiet: true, waitedMs: 300 });
  assert.equal(fallsQuiet.count(), 2);
  // loaded throughout: the same one timer's turn and two readings, the wait ending at its bound
  const staysLoaded = reader([
    [17.9, 15],
    [22.4, 15],
  ]);
  const loaded = waitForQuietHost({ read: staysLoaded.read, maxWaitMs: 300 });
  t.mock.timers.tick(300);
  assert.deepEqual(await loaded, { load: 22.4, cores: 15, limit: 7.5, quiet: false, waitedMs: 300 });
  assert.equal(staysLoaded.count(), 2);
});

test('the wait is set in seconds by FLIGHT_QUIET_WAIT_S, and the lines name the host load', () => {
  assert.equal(QUIET_WAIT_S, 120);
  assert.equal(quietWaitSeconds({}), 120);
  assert.equal(quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '' }), 120);
  assert.equal(quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '45' }), 45);
  assert.equal(quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '0' }), 0);
  assert.throws(() => quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: '-1' }), /FLIGHT_QUIET_WAIT_S a number of seconds, 0 or more/);
  assert.throws(() => quietWaitSeconds({ FLIGHT_QUIET_WAIT_S: 'soon' }), /FLIGHT_QUIET_WAIT_S a number of seconds, 0 or more/);

  assert.equal(
    retryLine('smoke', 'harbour', { load: 2.4, cores: 10, limit: 5, quiet: true, waitedMs: 0 }),
    'smoke: harbour flown once more at host load 2.4 of 10 cores',
  );
  assert.equal(
    retryLine('guard', 'harbour', { load: 6.8, cores: 15, limit: 7.5, quiet: true, waitedMs: 40_000 }),
    'guard: harbour waited 40 s for the host to fall under 7.5: flown once more at host load 6.8 of 15 cores',
  );
  assert.equal(
    retryLine('guard', 'harbour', { load: 22.4, cores: 15, limit: 7.5, quiet: false, waitedMs: 120_000 }),
    'guard: harbour waited 120 s for the host to fall under 7.5, and gave up: flown once more at host load 22.4 of 15 cores',
  );

  const flight = load => ({ host: { load, cores: 15 } });
  const flights = {
    candidate: { harbour: [flight(17.9), flight(22.9)], citadel: [flight(18)] },
    reference: { harbour: [flight(2.1), flight(2.3)] },
  };
  assert.equal(
    describeFlightLoads(['harbour'], flights),
    'host load after each flight: harbour lane 17.9, 22.9 / main 2.1, 2.3 of 15 cores',
  );
  assert.equal(
    describeFlightLoads(['harbour', 'citadel'], { candidate: flights.candidate }),
    'host load after each flight: harbour 17.9, 22.9; citadel 18.0 of 15 cores',
  );
});

// A stand-in world for runCityFlights: no browser and no flight. Each flight shows the next frame rate of `presented`, its
// trace events reach the tool as Chrome's would, and the host's one-minute load is the next of `loads` on a 15-core host.
function standInWorld(presented, loads, out) {
  const real = { loadavg: os.loadavg, cpus: os.cpus };
  const left = [...loads];
  os.loadavg = () => {
    assert.ok(left.length, 'the host was read more often than the script holds');
    return [left.shift(), 0, 0];
  };
  os.cpus = () => new Array(15);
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
    // the one other evaluation reads the page's error count
    async evaluate(fn, settings) {
      if (fn !== executeFlight) return 0;
      assert.ok(flight < presented.length, 'more flights than the script holds');
      const fps = presented[flight++];
      events = settings.directions.flatMap((direction, i) => leg(direction, i * 13e6, settings.legMs, fps));
      return { quality: 'high', resolution: [3840, 2160], centre: settings.centre };
    },
    screenshot: async () => {},
    close: async () => {},
  };
  const browser = { version: () => 'stand-in', newPage: async () => page, close: async () => {} };
  return {
    driver: {
      GPU: { args: [] },
      shell: 'shell',
      chromium: { launch: async () => browser, executablePath: () => 'chrome' },
      BASE: 'http://lane.test/',
      OUT: out,
      contract: 'WORLD',
      applyStorage: async () => {},
      enter: async () => {},
      printLog: async () => {},
    },
    // puts the real host readers back and leaves the readings the tool never took
    end: () => {
      Object.assign(os, real);
      return left;
    },
  };
}

// Runs the real tool over a stand-in world with `quietWait` seconds of wait allowed, on a clock that moves only when the
// tool sleeps (nothing in a stand-in run takes time but its sleeps). Keeps what it said, the error it threw, what it slept
// and where the clock stood at the end, and the readings of the host the tool never took.
async function flown(presented, loads, argv, quietWait = '0.3') {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'flight-guard-test-'));
  const world = standInWorld(presented, loads, out);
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
    });
  } catch (err) {
    error = err;
  } finally {
    console.log = log;
    if (env === undefined) delete process.env.FLIGHT_QUIET_WAIT_S;
    else process.env.FLIGHT_QUIET_WAIT_S = env;
    fs.rmSync(out, { recursive: true, force: true });
  }
  return { lines, error, ranMs: clock.ms, sleeps, unread: world.end() };
}

const SLOW =
  'smoke: harbour slow on try 1: each flown once more alone before failing (host load after each flight: harbour 17.9 of 15 cores)';

test('a slow smoke leg is flown once more after a wait for the host, and passes on a host that fell quiet', async () => {
  const { lines, error, ranMs, sleeps, unread } = await flown([42, 60], [17.9, 17.9, 6.8, 7], ['--smoke']);
  assert.equal(error, undefined);
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  // one poll, cut to the whole wait allowed (0.3 s): the host is read again once, after it
  assert.deepEqual(sleeps, [300], 'what the retry slept');
  assert.equal(ranMs, 300, 'the run waited exactly the sleep allowed before the retry flew');
  assert.deepEqual(
    lines.filter(line => /^(smoke: harbour|harbour outbound)/.test(line)).map(line => line.replace(/waited \d+ s/, 'waited N s')),
    [
      'harbour outbound: 42.0 presented FPS, 23.8 ms p99, 90 missed 60 Hz refreshes',
      SLOW,
      'smoke: harbour waited N s for the host to fall under 7.5: flown once more at host load 6.8 of 15 cores',
      'harbour outbound: 60.0 presented FPS, 16.7 ms p99, 0 missed 60 Hz refreshes',
    ],
  );
  assert.equal(lines.at(-1), 'smoke: all 1 short flight leg(s) passed');
});

test('a slow smoke leg that stays slow fails with the host load of each flight in its message', async () => {
  const { lines, error, ranMs, sleeps, unread } = await flown([42, 36], [17.9, 17.9, 22.4, 22.9], ['--smoke']);
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  // the host is still loaded after the one poll of the whole wait allowed: the retry flies without another
  assert.deepEqual(sleeps, [300], 'what the retry slept');
  assert.equal(ranMs, 300);
  assert.equal(
    error?.message,
    'harbour outbound: below 55 presented FPS (42.0, 36.0)\nsmoke: host load after each flight: harbour 17.9, 22.9 of 15 cores',
  );
  assert.equal(
    lines.find(line => line.includes('slow on try 1')),
    SLOW,
  );
  assert.match(
    lines.find(line => line.includes('once more at')),
    /^smoke: harbour waited \d+ s for the host to fall under 7\.5, and gave up: flown once more at host load 22\.4 of 15 cores$/,
  );
});

test('with no wait allowed a retry flies at once and still names the load', async () => {
  const { lines, error, ranMs, sleeps, unread } = await flown([42, 36], [17.9, 17.9, 22.9], ['--smoke'], '0');
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  assert.deepEqual(sleeps, [], 'nothing was slept');
  assert.equal(ranMs, 0, 'the run waited nothing');
  assert.ok(error);
  assert.equal(
    lines.find(line => line.includes('once more at')),
    'smoke: harbour flown once more at host load 17.9 of 15 cores',
  );
});

test('a guard flies a failed route once more on both builds after the wait, naming the load of each flight', async () => {
  // flights: main, lane, then the retry's lane and main; the host is loaded from the lane's first flight on
  const { lines, error, ranMs, sleeps, unread } = await flown(
    [60, 42, 60, 60],
    [2.1, 17.9, 17.9, 22.4, 22.6, 22.9],
    ['--guard', '--chrome', 'http://main.test/'],
  );
  assert.equal(error, undefined);
  assert.deepEqual(unread, [], 'every scripted reading of the host was taken');
  assert.deepEqual(sleeps, [300], 'what the retry slept');
  assert.equal(ranMs, 300);
  const said = lines.filter(line => line.startsWith('guard:') && !/: FPS /.test(line));
  assert.deepEqual(
    said.map(line => line.replace(/waited \d+ s/, 'waited N s')),
    [
      'guard: reference harbour http://main.test/',
      'guard: candidate harbour http://lane.test/',
      'guard: harbour failed a leg: each flown once more alone before the guard judges (host load after each flight: harbour lane 17.9 / main 2.1 of 15 cores)',
      'guard: harbour waited N s for the host to fall under 7.5, and gave up: flown once more at host load 22.4 of 15 cores',
      'guard: candidate harbour pass 2 of 2 http://lane.test/',
      'guard: reference harbour pass 2 of 2 http://main.test/',
      'guard: all 2 flight legs passed',
    ],
  );
});
