import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { drawOvercast } from '../rendering/sky/overcast.js';

const lights = () => ({
  sun: { intensity: 2, shadow: { intensity: 1 } },
  hemi: { intensity: 1, color: new THREE.Color(0.2, 0.3, 0.6), groundColor: new THREE.Color(0.1, 0.1, 0.1) },
  scene: { environmentIntensity: 1 },
});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is ${b}`);

test('a clear or unset sky leaves the lights as they are, day and night', () => {
  for (const day of [0, 1]) {
    const l = lights();
    drawOvercast(l, { cloud: undefined, snow: undefined, day });
    assert.deepEqual([l.sun.intensity, l.sun.shadow.intensity, l.hemi.intensity, l.scene.environmentIntensity], [2, 1, 1, 1]);
  }
});

test('a whole cloud by night takes the moon and greys the sky', () => {
  const l = lights();
  drawOvercast(l, { cloud: 1, day: 0 });
  near(l.sun.intensity, 0.1);
  near(l.hemi.intensity, 0.5);
  near(l.scene.environmentIntensity, 0.5);
  near(l.hemi.color.b, 0.6 + (0.39 - 0.6) * 0.8);
  assert.equal(l.sun.shadow.intensity, 1);
});

test('by day it closes the sun’s shadow, and over snow the air turns white', () => {
  const bare = lights(),
    snow = lights();
  drawOvercast(bare, { cloud: 1, day: 1 });
  assert.deepEqual([bare.sun.shadow.intensity, bare.hemi.intensity], [0, 1]);
  drawOvercast(snow, { cloud: 1, snow: 1, day: 1 });
  near(snow.hemi.intensity, 3.6);
  near(snow.scene.environmentIntensity, 2.2);
  near(snow.hemi.groundColor.r, 0.9);
});
