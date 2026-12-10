import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { bakeSeaPlume } from '../rendering/sea-plume.js';
import { sheetDepths, waterPlane } from '../rendering/water-material.js';

test('a sea outflow widens downstream and clears at its upstream, offshore and lateral edges', () => {
  const sheet = () => sheetDepths(waterPlane(40, 40, 40, 40), () => 5),
    geometry = sheet(),
    lake = sheet(),
    material = { uniforms: { uPlumeColor: { value: new THREE.Color() } } },
    plume = { mouth: { x: 2, z: -4 }, direction: [0, 2], length: 20, halfWidths: [2, 8], color: [0.2, 0.1, 0.04], strength: 0.9 },
    bank = geometry.attributes.aBank,
    index = (x, z) => (z + 20) * 41 + x + 20,
    at = (x, z) => bank.getY(index(x, z)) - 1;
  assert.equal(at(2, -4), 0);
  bakeSeaPlume(geometry, material, plume);
  assert.deepEqual(material.uniforms.uPlumeColor.value.toArray(), plume.color);
  assert.ok(Math.abs(at(2, -4) - 0.9) < 1e-6);
  assert.equal(bank.getZ(index(2, -4)), 0);
  assert.equal(bank.getZ(index(2, 6)), 0.5);
  assert.equal(bank.getW(index(7, 6)), -1);
  assert.equal(bank.getW(index(-3, 6)), 1);
  assert.equal(at(2, -7), 0);
  assert.ok(at(2, -5) > 0 && at(2, -5) < at(2, -4));
  assert.equal(at(5, -4), 0);
  assert.ok(at(5, 4) > 0);
  assert.ok(at(2, 12) > 0 && at(2, 12) < at(2, 4));
  assert.equal(at(2, 16), 0);
  assert.equal(at(-19, 4), 0);
  bakeSeaPlume(geometry, material, { ...plume, strength: 0 });
  assert.deepEqual(geometry.attributes.aBank.array, lake.attributes.aBank.array);
});
