import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { layOwnLight, layOwnSky } from '../rendering/sky/own-sky.js';

test("a space's own sky blends only the colours it names, by its share", () => {
  const env = { zenith: new THREE.Color(0, 0, 1), horizon: new THREE.Color(1, 1, 1), sunCol: new THREE.Color(1, 1, 0) };
  layOwnSky(env, { zenith: [1, 0, 0], share: 0.5 });
  assert.deepEqual(env.zenith.toArray(), [0.5, 0, 0.5]);
  assert.deepEqual(env.horizon.toArray(), [1, 1, 1], "a colour not named keeps the hour's");
  layOwnSky(env, { sun: [0, 0, 0] });
  assert.deepEqual(env.sunCol.toArray(), [0, 0, 0], 'the share is whole when not given');
});

test("a space's own light tints the hemisphere and scales the ambient strength", () => {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  const ambient = layOwnLight(hemi, { ground: [1, 1, 1], share: 1, ambientLight: 0.25 }, 2);
  assert.equal(ambient, 0.5);
  assert.deepEqual(hemi.groundColor.toArray(), [1, 1, 1]);
  assert.deepEqual(hemi.color.toArray(), [1, 1, 1]);
  assert.equal(layOwnLight(hemi, {}, 3), 3);
});

test('an own sky with followHour fades smoothly as daylight drops to night', () => {
  const own = { zenith: [0.5, 0.5, 0.5], horizon: [0.6, 0.6, 0.6], ambient: [0.8, 0.8, 0.8], ambientLight: 1.5, followHour: true };
  const dayEnv = { zenith: new THREE.Color(0, 0, 1), horizon: new THREE.Color(0, 0, 1), sunCol: new THREE.Color(1, 1, 1) };
  layOwnSky(dayEnv, own, 1);
  assert.deepEqual(dayEnv.zenith.toArray(), [0.5, 0.5, 0.5]);
  const nightEnv = {
    zenith: new THREE.Color(0.01, 0.02, 0.04),
    horizon: new THREE.Color(0.02, 0.03, 0.05),
    sunCol: new THREE.Color(1, 1, 1),
  };
  layOwnSky(nightEnv, own, 0);
  assert.deepEqual(nightEnv.zenith.toArray(), [0.01, 0.02, 0.04], 'night sky stays untouched at day=0');
  const hemi = new THREE.HemisphereLight(0x102030, 0x050505, 1);
  const nightAmb = layOwnLight(hemi, own, 0.7, 0);
  assert.equal(nightAmb, 0.7);
  assert.equal(hemi.color.getHex(), 0x102030);
});
