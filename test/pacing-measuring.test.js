import assert from 'node:assert/strict';
import test from 'node:test';
import { describeDevice } from '../runtime/device/device.js';
import { choosePostPipeline, createDeviceQuality, groundRenderOrder, resolveDevicePresets } from '../runtime/device/device-quality.js';
import { createQualityStore } from '../runtime/device/quality-store.js';
import { createQualityFit } from '../runtime/device/quality-fit.js';
import { createPerfWatch, formatLongFrameAttribution, formatLongFrameMessage } from '../runtime/frames/perf-watch.js';
import { createPerfBoxState, formatPerfBoxLines } from '../runtime/frames/perf-box-text.js';
import { attachPerfBoxWorker, createPerfBoxRenderer } from '../rendering/measure/perf-box-worker.js';
import { createPerfBox } from '../rendering/measure/perf-box.js';
import {
  createFrameSampler,
  formatTurnsResult,
  measureScenePlayback,
  median,
  parseLowTrials,
  holdStand,
  parseStandAt,
  summarizeRouteLeg,
} from '../runtime/frames/perf-probe.js';

function fakeStorage() {
  const store = new Map();
  return {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
  };
}

test('device helpers choose ground order, presets, store defaults, and post pipeline from Device', () => {
  const desktop = describeDevice({ memoryGB: 16, cores: 10 });
  const phone = describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 430, cores: 6 });
  const smallAndroid = describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 360, memoryGB: 4, cores: 4 });
  const tablet = describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 834, cores: 8 });

  assert.equal(groundRenderOrder(desktop), 0);
  assert.equal(groundRenderOrder(tablet), 0);
  assert.equal(groundRenderOrder(phone), 5);
  assert.equal(groundRenderOrder(smallAndroid, 7), 7);

  const base = {
    low: { post: false, samples: 0, taa: false, shadow: 0 },
    medium: { post: true, samples: 0, taa: true, shadow: 1024 },
    high: { post: true, samples: 0, taa: true, shadow: 2048 },
  };
  const overrides = {
    medium: { mirror: false, drawScale: 0.75, worldScale: 0.8, shadowEvery: 2 },
    low: { drawScale: 0.75, worldScale: 0.8 },
  };
  const deskPresets = resolveDevicePresets(base, desktop, overrides);
  const phonePresets = resolveDevicePresets(base, phone, overrides);
  assert.equal(deskPresets.medium.mirror, undefined);
  assert.equal(phonePresets.medium.mirror, false);
  assert.equal(phonePresets.medium.drawScale, 0.75);
  assert.equal(phonePresets.low.worldScale, 0.8);
  assert.equal(base.medium.mirror, undefined, 'base presets are not mutated');

  const gl = name => ({
    getContext: () => ({
      RENDERER: 1,
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 2 }),
      getParameter: () => name,
    }),
  });
  assert.equal(createDeviceQuality({ renderer: gl('Apple M1 Max'), device: desktop }).deviceQuality(), 'high');
  assert.equal(createDeviceQuality({ renderer: gl('Apple GPU'), device: phone }).deviceQuality(), 'medium');
  assert.equal(createDeviceQuality({ renderer: gl('Mali-G52'), device: smallAndroid }).deviceQuality(), 'low');
  assert.equal(createDeviceQuality({ renderer: gl('Apple GPU'), device: tablet }).deviceQuality(), 'medium');

  const host = { localStorage: fakeStorage(), sessionStorage: fakeStorage() };
  host.localStorage.setItem('world:quality-fit', 'low');
  const deskStore = createQualityStore('world', { device: desktop, storage: host });
  assert.equal(deskStore.keptFit(), 'low');
  const phoneStore = createQualityStore('world', { device: phone, query: new URLSearchParams('q=high'), storage: host });
  assert.equal(phoneStore.keptFit(), 'medium');
  assert.equal(phoneStore.keptOnce(true), 'high');
  assert.equal(phoneStore.keptOnce(), null);

  assert.deepEqual(choosePostPipeline({ preset: base.low, canvasSmooth: true, pixelRatio: 2 }), {
    enabled: false,
    samples: 2,
    taa: false,
  });
  assert.deepEqual(choosePostPipeline({ preset: base.low, canvasSmooth: false, pixelRatio: 1 }), {
    enabled: true,
    samples: 4,
    taa: false,
  });
  assert.deepEqual(choosePostPipeline({ preset: base.high, canvasSmooth: false, pixelRatio: 2 }), {
    enabled: true,
    samples: 0,
    taa: true,
  });
});

test('createQualityFit keeps fitting paused until all named holders release', () => {
  const state = { quality: 'high' };
  let now = 10000;
  const fit = createQualityFit({
    state,
    post: { on: true },
    cardBlocks: () => false,
    cardDone: () => Promise.resolve({ at: now }),
    store: { keptChoice: () => null, keptOnce: () => null, keptFit: () => 'high', keepFit() {}, keepChoice() {} },
    deviceQuality: () => 'high',
    applyQuality(name) {
      state.quality = name;
    },
    warmShaders() {},
    emit() {},
    noteLog() {},
    adaptiveResolution: false,
  });
  fit.startQuality();
  const later = performance.now() + 5000;
  assert.equal(fit.probeDue(later), true);
  fit.holdQuality(true);
  fit.holdQualityFor('pace', true);
  assert.equal(fit.probeDue(later + 5000), false);
  fit.holdQualityFor('pace', false);
  assert.equal(fit.probeDue(later + 10000), false, 'measure holder still holds');
  fit.holdQuality(false);
  assert.equal(fit.probeDue(later + 15000), true, 'resumes once all holders release');
});

test('perf watch formats long animation frames, coalesces stalls, and flags sustained slow frames', () => {
  const attr = formatLongFrameAttribution(
    {
      startTime: 2000,
      duration: 150,
      styleAndLayoutStart: 2130,
      scripts: [
        { startTime: 2010, duration: 80, sourceFunctionName: 'tickWorld', sourceURL: 'https://x.test/app/main.js?hash=1' },
        { startTime: 2095, duration: 30, invoker: 'RAF', sourceURL: 'https://x.test/app/chunk.js' },
      ],
    },
    2000,
  );
  assert.equal(attr, 'tickWorld in main.js 80 ms, RAF in chunk.js 30 ms, style, layout and paint 20 ms');
  assert.equal(formatLongFrameMessage(3, 184.6, attr), `long frame of 185 ms (the worst of 3 over 100 ms): ${attr}`);

  let clock = 500;
  const logs = [];
  const flushes = [];
  let active = true;
  const page = {
    performance: { now: () => clock },
    setTimeout: () => 1,
    clearTimeout() {},
  };
  const watch = createPerfWatch({
    noteLog: (kind, text) => logs.push([kind, text]),
    beforeLogRead: fn => flushes.push(fn),
    isActive: () => active,
    subject: () => 'valley',
    page,
  });
  watch.startFrameWatch();
  clock = 1000;
  watch.watchFrame(140, 88);
  clock = 1500;
  watch.watchFrame(190, 120);
  for (const flush of flushes) flush();
  assert.equal(logs.length, 2);
  assert.match(logs[0][1], /long frame of 140 ms: the script's update and draw 88 ms/);
  assert.match(logs[1][1], /long frame of 190 ms: the script's update and draw 120 ms/);

  watch.resetPacing();
  for (let i = 0; i < 160; i++) watch.watchFrame(25, 10);
  assert.ok(logs.some(([, text]) => text.startsWith('sustained slow frames: 40.0 FPS')));
  active = false;
  watch.dispose();
});

test('createPerfWatch ignores LoAF entries completed while inactive even if delivered after becoming active', () => {
  let clock = 1000;
  let active = true;
  let deliver = null;
  const logs = [];
  class FakeObserver {
    static supportedEntryTypes = ['long-animation-frame'];
    constructor(cb) {
      deliver = cb;
    }
    observe() {}
    disconnect() {}
  }
  const page = {
    performance: { now: () => clock },
    setTimeout: () => 1,
    clearTimeout() {},
    PerformanceObserver: FakeObserver,
  };
  const watch = createPerfWatch({
    noteLog: (kind, text) => logs.push([kind, text]),
    isActive: () => active,
    subject: () => 'scene',
    page,
  });
  watch.startFrameWatch();

  // Enter a veiled transition (`active = false`), run a slow hidden compile frame, then reveal (`active = true`).
  active = false;
  clock = 2150;
  watch.watchFrame(150, 7);
  clock = 2167;
  watch.watchFrame(17, 2);
  active = true;

  // Browser delivers the LoAF for the hidden 2000..2150 ms frame right after reveal: must be ignored.
  clock = 2170;
  deliver({ getEntries: () => [{ startTime: 2000, duration: 150, scripts: [] }] });
  watch.flush();
  assert.equal(logs.length, 0);

  // A genuine stall after reveal (2200..2330 ms) is still captured and attributed.
  clock = 2335;
  deliver({
    getEntries: () => [
      {
        startTime: 2200,
        duration: 130,
        scripts: [{ startTime: 2205, duration: 110, sourceFunctionName: 'tick', sourceURL: 'https://x/app.js' }],
      },
    ],
  });
  watch.flush();
  assert.equal(logs.length, 1);
  assert.match(logs[0][1], /long frame of 130 ms: tick in app\.js 110 ms/);
  watch.dispose();
});

test('perf box formats lines, draws onto a 2D canvas, and falls back to plain text on the page', () => {
  const kept = createPerfBoxState();
  const lines1 = formatPerfBoxLines(kept, {
    seconds: 0.5,
    frames: 30,
    scriptMs: 120,
    cardMs: 8.5,
    wide: 3840,
    high: 2160,
    memory: { script: 30 * 1048576, meshes: 120 * 1048576, textures: 80 * 1048576, targets: 40 * 1048576 },
    threads: 5,
  });
  assert.deepEqual(lines1, [
    '60 fps',
    '3840 x 2160 px',
    'RAM ~270 MB',
    '  heap & buffers ~30 MB',
    '  meshes ~120 MB',
    '  textures ~80 MB',
    '  frame ~40 MB',
    'CPU 24%',
    'GPU 51%',
    'threads 5',
  ]);
  const lines2 = formatPerfBoxLines(kept, {
    seconds: 0.5,
    frames: 30,
    scriptMs: 900,
    cardMs: null,
    wide: 1920,
    high: 1080,
    memory: null,
    threads: 2,
  });
  assert.ok(lines2.includes('RAM ~270 MB'), 'keeps previous memory estimate');
  assert.ok(lines2.includes('CPU 100%'), 'clamps share to 100%');
  assert.ok(!lines2.some(line => line.startsWith('GPU')));

  const painted = [];
  const resizes = [];
  const pen = {
    setTransform() {},
    clearRect() {},
    fillText: (text, x, y) => painted.push([text, x, y]),
  };
  const canvas = { width: 0, height: 0, getContext: () => pen };
  const renderer = createPerfBoxRenderer({ canvas, density: 2, onResize: size => resizes.push(size) });
  renderer.draw(lines1);
  assert.deepEqual(resizes, [{ wide: 184, high: 172 }]);
  assert.equal(canvas.width, 368);
  assert.equal(canvas.height, 344);
  assert.equal(painted.length, lines1.length);

  // Worker port wrapper
  const posted = [];
  const port = { onmessage: null, postMessage: msg => posted.push(msg) };
  attachPerfBoxWorker({ port });
  port.onmessage({ data: { canvas: { width: 0, height: 0, getContext: () => pen }, density: 1 } });
  port.onmessage({ data: { seconds: 0.5, frames: 30, scriptMs: 60, cardMs: 5, wide: 1280, high: 720, memory: null, threads: 2 } });
  assert.deepEqual(posted, [{ wide: 184, high: 92 }]);

  // Page-side text fallback
  const textEl = { textContent: '' };
  const box = createPerfBox({
    canvas: () => ({ hidden: true }),
    textElement: () => textEl,
    measureMemory: () => ({ script: 0, meshes: 10 * 1048576, textures: 5 * 1048576, targets: 2 * 1048576 }),
    workerCount: () => 2,
    page: {
      window: { requestIdleCallback: fn => fn() },
      performance: { now: () => 4000 },
      navigator: {},
      setTimeout: fn => fn(),
    },
  });
  box.show({ seconds: 0.5, frames: 30, scriptMs: 100, cardMs: 8, wide: 1600, high: 900 });
  assert.ok(textEl.textContent.includes('1600 x 900 px'));
  assert.ok(textEl.textContent.includes('threads 3'));
  box.dispose();
});

test('perf probe helpers compute medians, turn comparisons, stand-at, low trials, and route summaries', async () => {
  assert.equal(median([58, 52, 56, 54]), 56);
  assert.equal(formatTurnsResult([58, 57, 56, 59], [52, 50, 51, 53]), '58 against 52 as it is (by turns: 58 57 56 59 against 52 50 51 53)');
  assert.deepEqual(parseStandAt('10,20,5,1.5,-0.2'), { x: 10, z: 20, up: 5, yaw: 1.5, pitch: -0.2 });
  assert.equal(parseStandAt(''), null);

  const presets = { low: { shadow: 0, grass: 0, treeDist: 800, treeDensity: 0.5, treeHi: -1e9 } };
  assert.deepEqual(parseLowTrials('grass:18;treeHi:20;drawScale:0.6,worldScale:1', presets), [
    [['grass'], [18]],
    [['treeHi'], [20]],
    [
      ['drawScale', 'worldScale'],
      [0.6, 1],
    ],
  ]);
  assert.deepEqual(parseLowTrials('', presets, [['shadow'], ['treeDist', 'treeDensity']]), [
    [['shadow'], [0]],
    [
      ['treeDist', 'treeDensity'],
      [800, 0.5],
    ],
  ]);

  assert.equal(
    summarizeRouteLeg('out', [16, 17, 28, 54, 112], 500),
    'out: 10 frames a second, 3 stood over 25 ms, 2 over 50, 1 over 100, the longest 112 ms',
  );

  let frame = 0,
    now = 0,
    flag = false;
  const sampler = createFrameSampler({
    getFrame: () => frame,
    clock: () => now,
    wait: async ms => {
      now += ms;
      frame += Math.round((ms * (flag ? 60 : 50)) / 1000);
    },
    loopMs: 1000,
    switchSettleMs: 100,
    turns: 2,
  });
  assert.equal(await sampler.shown(), 50);
  assert.equal(
    await sampler.shownWithout(
      () => (flag = true),
      () => (flag = false),
    ),
    60,
  );
  assert.equal(
    await sampler.byTurns(
      () => (flag = true),
      () => (flag = false),
    ),
    '60 against 50 as it is (by turns: 60 60 against 50 50)',
  );
});

test('scene probe measures whole playback, its slowest complete window, and fitting changes', async () => {
  let now = 0,
    frame = 0;
  const sceneSeconds = () => Math.max(0, Math.min(13, (now - 200) / 1000)),
    logs = [];
  const result = await measureScenePlayback({
    getFrame: () => frame,
    getScene: () => (now < 200 ? null : { id: 'crossing', seconds: sceneSeconds(), active: now < 13200 }),
    getQuality: () => (sceneSeconds() >= 10 ? 'low' : 'medium'),
    getWorldScale: () => (sceneSeconds() >= 5 ? 0.6 : 0.8),
    noteLog: (kind, text) => logs.push([kind, text]),
    clock: () => now,
    wait: async ms => {
      const before = sceneSeconds();
      now += ms;
      const after = sceneSeconds(),
        middle = (before + after) / 2,
        fps = middle >= 5 && middle < 10 ? 30 : 60;
      frame += (after - before) * fps;
    },
  });

  assert.equal(result.windows.length, 3);
  assert.ok(Math.abs(result.fps - 630 / 13) < 0.0001);
  assert.equal(result.slowest.from, 5);
  assert.equal(result.slowest.to, 10);
  assert.ok(Math.abs(result.slowest.fps - 30) < 0.0001);
  assert.deepEqual(result.presets, ['medium', 'low']);
  assert.deepEqual(result.worldScales, [0.8, 0.6]);
  assert.equal(logs.length, 4);
  assert.match(logs[1][1], /5\.0-10\.0s: 30\.0 FPS/);
  assert.match(logs[3][1], /whole: 48\.5 FPS.*slowest 5\.0-10\.0s at 30\.0 FPS.*presets medium > low.*world scales 0\.80 > 0\.60/);
});

test('holdStand keeps the eye where ?at= asked when the world sets its visitor down at an arrival later', async () => {
  const player = { x: 0, z: 0, y: 0, yaw: 0, pitch: 0 },
    world = {
      flying: false,
      setFly(on) {
        this.flying = on;
      },
      placePlayer(x, z, yaw) {
        Object.assign(player, { x, z, yaw });
      },
      player,
      space: { ground: () => 3 },
    };
  let waited = 0;
  // a pocket opening mid-settle: its arrival puts the visitor back at its door
  const wait = async ms => {
    waited += ms;
    if (waited === 500) Object.assign(player, { x: 900, z: 900, y: 0, pitch: 0 });
  };
  await holdStand(world, parseStandAt('10,20,1.5,3,-0.1'), wait, 1000);
  assert.deepEqual([player.x, player.z, player.y, player.yaw, player.pitch], [10, 20, 4.5, 3, -0.1]);
  assert.equal(world.flying, true);
  assert.equal(waited, 1000);
});
