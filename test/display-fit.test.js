import test from 'node:test';
import assert from 'node:assert/strict';
import { createViewLens, createViewportSizer, watchPixelDensity } from 'roamwright/rendering/gpu/viewport.js';
import { createQualityFit } from 'roamwright/runtime/device/quality-fit.js';

test('native output fits presets without applying or overwriting a saved scale', () => {
  for (const adaptiveResolution of [false, true]) {
    const scales = [];
    const writes = [];
    const presets = [];
    const fit = createQualityFit({
      adaptiveResolution,
      state: { quality: 'medium' },
      post: { on: true },
      store: {
        keptChoice: () => 'medium',
        keptOnce: () => null,
        keptFit: () => 'medium',
        keptScale: () => 0.75,
        keepChoice() {},
        keepScale: (...args) => writes.push(args),
      },
      applyQuality: name => presets.push(name),
      setDrawScale: scale => scales.push(scale),
      warmShaders() {},
    });
    fit.startQuality();
    fit.chooseQuality('high');
    assert.deepEqual(presets, ['medium', 'high']);
    assert.deepEqual(scales, adaptiveResolution ? [0.75, 1] : []);
    assert.deepEqual(writes, adaptiveResolution ? [['high', 1]] : []);
  }
});

test('sizing reports actual physical pixels through window resizes and explicit captures', () => {
  const canvas = {};
  const renderer = {
    domElement: canvas,
    setDrawingBufferSize(w, h, density) {
      canvas.width = Math.floor(w * density);
      canvas.height = Math.floor(h * density);
    },
  };
  let width = 1200,
    height = 800;
  const sizes = [];
  const v = createViewportSizer({
    renderer,
    width: () => width,
    height: () => height,
    density: () => 2,
    limit: { width: 2400, height: 1600 },
    onResize: (...dimensions) => sizes.push(dimensions),
  });
  v.resize();
  width = 1600;
  v.resize();
  v.holdSize(1500, 1000, 2);
  width = 700;
  height = 450;
  v.resize();
  v.holdSize();
  assert.deepEqual(sizes, [
    [1200, 800, 2400, 1600],
    [1600, 800, 2400, 1200],
    [1500, 1000, 2400, 1600],
    [1500, 1000, 2400, 1600],
    [700, 450, 1400, 900],
  ]);
  assert.deepEqual(v.drawnSize(), [1400, 900]);
});

test('density observer rearms on its new display and releases the current listener', () => {
  const queries = [];
  const host = {
    devicePixelRatio: 2,
    matchMedia(media) {
      const query = Object.assign(new EventTarget(), { media });
      queries.push(query);
      return query;
    },
  };
  let changes = 0;
  const stop = watchPixelDensity(() => changes++, host);
  host.devicePixelRatio = 1;
  queries[0].dispatchEvent(new Event('change'));
  assert.equal(queries[1].media, '(resolution: 1dppx)');
  stop();
  queries[1].dispatchEvent(new Event('change'));
  assert.equal(changes, 1);
});

test('slow frames on a native output still lower the automatic preset', async () => {
  const state = { quality: 'medium' };
  let clock = performance.now(),
    fence = 0;
  const fit = createQualityFit({
    adaptiveResolution: false,
    state,
    post: { on: true },
    store: { keptChoice: () => null, keptOnce: () => null, keptFit: () => 'medium', keepFit() {} },
    applyQuality(name) {
      state.quality = name;
    },
    warmShaders() {},
    emit() {},
    noteLog() {},
    cardBlocks: () => true,
    cardDone: () => Promise.resolve({ at: (fence += 25) }),
  });
  fit.startQuality();
  for (let frame = 0; frame < 800 && state.quality === 'medium'; frame++) {
    clock += 25;
    if (fit.probeDue(clock)) {
      fit.probed(clock);
      await new Promise(resolve => setImmediate(resolve));
    }
  }
  assert.equal(state.quality, 'low');
});

test("the target, the slow mark, the scales and which presets are drawn smaller are the caller's", async () => {
  const state = { quality: 'high' },
    scales = [];
  let clock = 0,
    fence = 0;
  const fit = createQualityFit({
    state,
    post: { on: true },
    store: { keptChoice: () => null, keptOnce: () => null, keptFit: () => 'high', keptScale: () => 1, keepFit() {}, keepScale() {} },
    applyQuality(name) {
      state.quality = name;
    },
    setDrawScale: scale => scales.push(scale),
    warmShaders() {},
    emit() {},
    noteLog() {},
    cardBlocks: () => true,
    cardDone: () => Promise.resolve({ at: (fence += 30) }),
    targetFps: 30,
    slowFps: 28,
    scales: [1, 0.5],
    scaledPresets: ['high'],
  });
  fit.startQuality();
  // Frames of 30 ms a frame shown 25 times a second: slow for a target of 30, so High is drawn at half before it steps down.
  for (let frame = 0; frame < 800 && scales.length < 2; frame++) {
    clock += 40;
    if (fit.probeDue(clock)) {
      fit.probed(clock);
      await new Promise(resolve => setImmediate(resolve));
    }
  }
  assert.deepEqual(scales, [1, 0.5]);
  assert.equal(state.quality, 'high');
});

test('the lens is taller on a tall screen, its points follow it, and what holds a lens of its own keeps it', () => {
  let projected = 0;
  const camera = { fov: 50, aspect: 1, updateProjectionMatrix: () => projected++ },
    lens = createViewLens({ renderer: { domElement: { height: 900 } }, camera, wide: 60, tall: 75 }),
    { value: far } = lens.pointScale;
  assert.equal(lens.fit(1600, 900), 60);
  assert.deepEqual([camera.fov, camera.aspect], [60, 1600 / 900]);
  lens.setFov(60.01);
  assert.equal(projected, 1, 'a turn that nobody sees costs nothing');
  lens.setFov(30);
  assert.ok(lens.pointScale.value > far * 2, 'a narrow lens draws the points larger');
  assert.equal(lens.fit(450, 900, true), 75);
  assert.deepEqual([camera.fov, camera.aspect], [30, 0.5]);
});
