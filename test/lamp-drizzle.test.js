import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { LAMP_DRIZZLE, createLampDrizzle } from '../rendering/towns/lamp-drizzle.js';
import { lampsOf } from '../rendering/towns/street-light-map.js';

test('rain is seen under every street lamp by night, and there is nothing to draw by day or when it is dry', () => {
  const uniforms = cityUniforms(),
    { items } = planQuarter({ seed: 7 }).fittings,
    lamps = lampsOf(items),
    drizzle = createLampDrizzle({ lamps, uniforms });
  assert.equal(drizzle.mesh.geometry.instanceCount, items.filter(({ kind }) => kind === 'lamp' || kind === 'lantern').length);
  for (const { high } of lamps) assert.ok(high > 3 && high < 9, `a lamp hangs ${high} m up`);
  uniforms.uNight.value = 1;
  drizzle.update(1, 0);
  assert.equal(drizzle.mesh.visible, false);
  drizzle.update(1, 0.8);
  assert.equal(drizzle.mesh.visible, true);
  assert.equal(drizzle.mesh.material.uniforms.uLampColour, uniforms.uLampColour, 'it shines in the colour of the lamps');
  uniforms.uNight.value = 0;
  drizzle.update(1, 0.8);
  assert.equal(drizzle.mesh.visible, false);
  const scene = new THREE.Scene();
  scene.add(drizzle.mesh);
  drizzle.dispose();
  assert.equal(scene.children.length, 0);
});

test('its figures are told one by one, and what is not told stays', () => {
  const { mesh } = createLampDrizzle({ lamps: [{ x: 0, y: 5, z: 0 }], uniforms: cityUniforms(), look: { reach: 3, falls: 0.8 } }),
    { uReach, uFalls, uSpread } = mesh.material.uniforms;
  assert.deepEqual([uReach.value, uFalls.value, uSpread.value], [3, 0.8, LAMP_DRIZZLE.spread]);
});
