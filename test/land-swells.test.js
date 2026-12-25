import assert from 'node:assert/strict';
import test from 'node:test';
import { createLandSwells, SWELL_DEFAULTS } from '../geometry/land/land-swells.js';

// A smooth stand-in for a land's fractal noise, 0.5 on average.
const noise = (x, z) => 0.5 + 0.5 * Math.sin(x * 6.1) * Math.cos(z * 4.3);

test('swells are nothing at the shore and where held, and grow toward the hills', () => {
  const swellAt = createLandSwells({ noise, swells: { height: 4, rise: 3 } });
  assert.equal(swellAt(100, 200, 0), 0, 'none at the shore');
  assert.equal(swellAt(100, 200, 2000, 1), 0, 'none where held level');
  let nearCoast = 0,
    nearHills = 0;
  for (let x = 0; x < 4000; x += 37) {
    nearCoast = Math.max(nearCoast, Math.abs(swellAt(x, 300, 300)));
    nearHills = Math.max(nearHills, Math.abs(swellAt(x, 300, 5000)));
  }
  assert.ok(nearCoast > 0.5 && nearCoast < 5, `low swells near the coast (${nearCoast})`);
  assert.ok(nearHills > nearCoast * 2 && nearHills <= 12, `higher toward the hills (${nearHills})`);
  assert.ok(Math.abs(swellAt(10, 10, 5000, 0.5) - swellAt(10, 10, 5000) / 2) < 1e-12, 'half held is half as high');
});

test('swells average out to nothing, so the land keeps its level', () => {
  const swellAt = createLandSwells({ noise });
  let sum = 0,
    n = 0;
  for (let x = 0; x < 9000; x += 13) for (let z = 0; z < 9000; z += 290) ((sum += swellAt(x, z, 6000)), n++);
  assert.ok(Math.abs(sum / n) < 0.2, `mean ${sum / n}`);
  assert.equal(SWELL_DEFAULTS.wavelength, 900);
  assert.throws(() => createLandSwells({}), /noise/);
});
