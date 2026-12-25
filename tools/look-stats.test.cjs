'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateThresholds, measureLookStats } = require('./look-stats.cjs');

test('measureLookStats computes luminance, contrast, saturation, green spread, thirds, and flatness', () => {
  const width = 24,
    height = 24,
    rgba = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (y < 8) {
        // Sky third: bright cool blue, with two clipped sun pixels.
        const sun = x < 2 && y < 2;
        rgba[idx] = sun ? 255 : 150;
        rgba[idx + 1] = sun ? 255 : 185;
        rgba[idx + 2] = sun ? 255 : 230;
        rgba[idx + 3] = 255;
      } else if (y < 16) {
        // Middle third: varied green foliage (warm yellow-green on left, cool pine green on right).
        const t = x / (width - 1);
        rgba[idx] = Math.round(95 - 55 * t);
        rgba[idx + 1] = Math.round(145 - 35 * t);
        rgba[idx + 2] = Math.round(45 + 35 * t);
        rgba[idx + 3] = 255;
      } else {
        // Bottom third: textured sunlit/shaded ground so flatness stays low.
        const checker = ((x + y) % 2) * 28;
        rgba[idx] = 95 + checker;
        rgba[idx + 1] = 82 + checker;
        rgba[idx + 2] = 64 + checker;
        rgba[idx + 3] = 255;
      }
    }
  }

  const stats = measureLookStats(rgba, width, height);
  assert.ok(stats.brightness > 0.35 && stats.brightness < 0.65);
  assert.ok(stats.contrast > 0.12);
  assert.ok(stats.saturation > 0.15 && stats.saturation < 0.68);
  assert.ok(stats.clipped > 0 && stats.clipped < 0.02);
  assert.equal(stats.crushed, 0);
  assert.ok(stats.greenShare > 0.3);
  assert.ok(stats.greenHueSpread > 8);
  assert.ok(stats.greenLightSpread > 0.02);
  assert.ok(stats.topThirdLum > stats.bottomThirdLum);
  assert.ok(stats.topBottomDelta > 0.2);
  assert.equal(stats.bottomFlatness, 0);
  assert.deepEqual(evaluateThresholds(stats), []);
});

test('evaluateThresholds warns when clipped, crushed, saturation, or contrast cross limits', () => {
  const width = 12,
    height = 12,
    rgba = new Uint8Array(width * height * 4);
  // Flat pure saturated magenta/red at near-uniform brightness -> low contrast + high saturation.
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 220;
    rgba[i + 1] = 20;
    rgba[i + 2] = 30;
    rgba[i + 3] = 255;
  }
  const stats = measureLookStats(rgba, width, height);
  const warnings = evaluateThresholds(stats);
  assert.ok(warnings.some(w => w.startsWith('saturation')));
  assert.ok(warnings.some(w => w.startsWith('contrast')));
  assert.equal(stats.bottomFlatness, 1);
});
