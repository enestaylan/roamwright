'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { stringifyYaml } = require('./yaml.cjs');
const { compareLookFiles, filterLookSuites, formatLookCaption } = require('./look-guard.cjs');
const { diffRgbaFrames, measureFrameSteadiness } = require('./look-compare.cjs');

test('filterLookSuites narrows by land, substring, lands-only, and scenes-only', () => {
  const suites = [
    {
      land: 'north',
      address: 'harbour',
      views: [{ id: 'north-harbour-noon' }, { id: 'north-forest-dawn' }],
      scenes: [{ eventId: 'arrival', beats: [{ id: 'scene-arrival-wide', t: 10 }] }],
    },
    {
      land: 'south',
      address: 'oasis',
      views: [{ id: 'south-oasis-dusk' }],
      scenes: [],
    },
  ];
  assert.equal(filterLookSuites(suites, { landFilter: 'south' }).length, 1);
  assert.equal(filterLookSuites(suites, { onlyFilter: 'harbour' })[0].views.length, 1);
  assert.equal(filterLookSuites(suites, { landsOnly: true })[0].scenes.length, 0);
  const scenesOnly = filterLookSuites(suites, { scenesOnly: true });
  assert.equal(scenesOnly.length, 1);
  assert.equal(scenesOnly[0].views.length, 0);
  assert.equal(scenesOnly[0].scenes[0].beats.length, 1);
});

test('formatLookCaption and compareLookFiles report OK, drift, strict failure, and keep mode', () => {
  const sample = {
    brightness: 0.42,
    contrast: 0.18,
    saturation: 0.31,
    clipped: 0.01,
    crushed: 0.02,
    greenHueSpread: 12,
    greenLightSpread: 0.06,
    topBottomDelta: 0.12,
    bottomFlatness: 0.25,
  };
  assert.match(formatLookCaption('harbour-noon', sample, []), /harbour-noon  L:0\.42/);
  assert.match(formatLookCaption('harbour-noon', sample, ['clipped 8%']), /\[WARN: clipped 8%\]/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'look-guard-test-'));
  try {
    const measured = path.join(dir, 'look.yaml'),
      baseline = path.join(dir, 'baseline.yaml');
    fs.writeFileSync(
      measured,
      stringifyYaml({ when: '2026-12-01T00:00:00Z', commit: 'abc123', gpu: 'TestGPU', views: { 'harbour-noon': sample } }),
    );
    const kept = compareLookFiles({ measuredPath: measured, baselinePath: baseline, mode: 'keep' });
    assert.equal(kept.exitCode, 0);
    assert.ok(fs.existsSync(baseline));

    const clean = compareLookFiles({ measuredPath: measured, baselinePath: baseline, mode: '--strict' });
    assert.equal(clean.exitCode, 0);
    assert.equal(clean.driftCount, 0);

    const driftedSample = { ...sample, brightness: 0.65 };
    fs.writeFileSync(
      measured,
      stringifyYaml({ when: '2026-12-01T00:01:00Z', commit: 'def456', gpu: 'TestGPU', views: { 'harbour-noon': driftedSample } }),
    );
    const drifted = compareLookFiles({ measuredPath: measured, baselinePath: baseline, mode: '--strict' });
    assert.equal(drifted.exitCode, 1);
    assert.equal(drifted.driftCount, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('diffRgbaFrames and measureFrameSteadiness compute exact pixel deltas', () => {
  const a = new Uint8Array(4 * 4 * 4).fill(100);
  const b = new Uint8Array(a);
  b[(2 * 4 + 1) * 4] = 120; // pixel (1, 2) differs by 20 in red
  const diff = diffRgbaFrames(a, b, 4, 4, 2);
  assert.deepEqual(diff, { pixels: 16, width: 4, differ: 1, most: 20, box: [1, 2, 1, 2] });

  const c = new Uint8Array(a);
  c[(2 * 4 + 1) * 4] = 190; // channel R +90 => luma average +30 (> 24)
  const steady = measureFrameSteadiness([a, b, c], 4, 4, [0, 0, 1, 1]);
  assert.equal(steady.pixels, 16);
  assert.equal(steady.over8, 1);
  assert.equal(steady.over24, 1);
  assert.equal(steady.most, 30);
});
