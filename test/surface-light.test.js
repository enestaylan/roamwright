import assert from 'node:assert/strict';
import test from 'node:test';
import { thinSurfaceLight } from '../rendering/surface-light.js';

test('light through a thin surface reads the sun shadow only when asked, and then for its sunlit and glowing shares', () => {
  const open = thinSurfaceLight({ sky: 0.4, sun: 0.3, glow: 0.45, sunlight: 'uSunLight' }),
    shaded = thinSurfaceLight({ sky: 0.4, sun: 0.3, glow: 0.45, sunlight: 'uSunLight', shadowed: true });
  assert.doesNotMatch(open, /sunShadow/);
  assert.match(shaded, /throughShadow = sunShadow\(\)/);
  assert.equal(shaded.match(/\(uSunLight\) \* throughShadow/g).length, 2, 'the sun through the surface and its glow are both shaded');
  assert.match(shaded, /dot\( normal, directionalLights\[0\]\.direction \) < 0\.0/, 'only a face turned away from the sun reads it');
});
