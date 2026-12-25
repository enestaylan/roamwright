import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCityLamplight } from '../rendering/light/lamp-maps.js';
import { CITY_GLOW_FALLOFF, createCityGlow, createStreetLampNight } from '../rendering/towns/street-lamps.js';
import { withCanvasStub } from './canvas-stub.js';

test('createCityGlow builds an additive sprite with radial falloff texture', () => {
  withCanvasStub(() => {
    const sprite = createCityGlow({
      color: new THREE.Color(0.2, 0.9, 0.75),
      size: [500, 240],
      position: [100, 60, -200],
      resolution: 64,
      falloff: CITY_GLOW_FALLOFF,
      renderOrder: 9,
    });
    assert.ok(sprite instanceof THREE.Sprite);
    assert.deepEqual(sprite.position.toArray(), [100, 60, -200]);
    assert.deepEqual(sprite.scale.toArray(), [500, 240, 1]);
    assert.equal(sprite.renderOrder, 9);
    assert.equal(sprite.material.blending, THREE.AdditiveBlending);
    assert.equal(sprite.material.depthWrite, false);
    assert.equal(sprite.material.opacity, 0);
    const { width, height, data } = sprite.material.map.image.pixels;
    assert.equal(width, 64);
    assert.equal(height, 64);
    // Corner alpha is 0 while near-centre alpha is strongly lit.
    assert.equal(data[3], 0);
    const centerIdx = (Math.round(64 * (78 / 128)) * 64 + 32) * 4;
    assert.ok(data[centerIdx + 3] > 220);
  });
});

test('createStreetLampNight updates uniforms, glow fade, wall wash and near lamp culling', () => {
  withCanvasStub(() => {
    const uniforms = {
      night: { value: 0 },
      litShare: { value: 0 },
      time: { value: 0 },
      sky: { value: new THREE.Color() },
    };
    const camera = new THREE.PerspectiveCamera();
    const glow = createCityGlow({ color: 0xffaa44 });
    const lamps = {
      glow,
      posts: { visible: true },
      panes: { visible: true },
      mantles: { visible: true },
      wallWash: { visible: false },
    };
    const update = createStreetLampNight({ uniforms, camera, center: { x: 50, z: -20 }, lamps });
    const horizon = new THREE.Color(0.4, 0.5, 0.6);

    // Daytime close to town: night = 0, wall wash and glow hidden, near lamps visible.
    camera.position.set(100, 10, -20);
    assert.equal(update(0, 0, 0.5, 3.5, horizon), 0);
    assert.equal(uniforms.night.value, 0);
    assert.equal(uniforms.time.value, 3.5);
    assert.ok(Math.abs(uniforms.sky.value.r - 0.22) < 1e-6);
    assert.equal(lamps.wallWash.visible, false);
    assert.equal(glow.visible, false);
    assert.equal(lamps.posts.visible, true);

    // Night far from town: night = 1, wall wash and glow shown, near lamp meshes culled.
    camera.position.set(750, 20, -20);
    assert.equal(update(1, 0, 0.9, 12, horizon), 1);
    assert.equal(uniforms.night.value, 1);
    assert.ok(uniforms.litShare.value > 0);
    assert.equal(lamps.wallWash.visible, true);
    assert.equal(glow.visible, true);
    assert.ok(glow.material.opacity > 0.4);
    assert.equal(lamps.posts.visible, false);
    assert.equal(lamps.panes.visible, false);
    assert.equal(lamps.mantles.visible, false);
  });
});

test('createCityLamplight bakes city texel maps, attaches distant light points and binds nearest city', () => {
  const camera = new THREE.PerspectiveCamera();
  const map = { value: null };
  const rect = { value: new THREE.Vector4() };
  const night = { value: 1 };
  const tintUniform = { value: new THREE.Color() };
  let activeLand = 'alpha';
  let watched = 0;

  const registry = createCityLamplight({
    camera,
    map,
    rect,
    night,
    land: () => activeLand,
    pointScale: { value: 600 },
    tint: { uniform: tintUniform, color: [1, 0.6, 0.25] },
    watch: () => {
      watched++;
    },
    pointColor: [0.9, 0.7, 0.4],
  });

  const spA = { id: 'alpha', group: new THREE.Group() };
  const spB = { id: 'beta', group: new THREE.Group() };
  const pA = registry.addCity(spA, 0, 0, { lamps: [0, 0, 10, 5], lights: new Float32Array([0, 3, 0, 10, 3, 5]) });
  const pB = registry.addCity(spB, 500, 0, { lamps: [500, 0, 512, 8], lights: new Float32Array([500, 3, 0, 512, 3, 8]) });
  assert.equal(registry.count(), 2);
  assert.equal(watched, 1);
  assert.deepEqual(tintUniform.value.toArray(), [1, 0.6, 0.25]);
  assert.equal(registry.addCity(spA, 0, 0, { lamps: [], lights: new Float32Array(0) }), null);

  camera.position.set(20, 20, 0);
  registry.bindNearest();
  assert.ok(map.value !== null);
  assert.equal(pA.visible, true);

  activeLand = 'beta';
  camera.position.set(510, 20, 0);
  registry.bindNearest();
  assert.ok(rect.value.x > 400);
  assert.equal(pB.visible, true);

  night.value = 0;
  registry.bindNearest();
  assert.equal(pA.visible, false);
  assert.equal(pB.visible, false);

  // An inactive town hides its distant points and unbinds its wall lamp map even at night.
  let litA = true;
  const spC = { id: 'gamma', group: new THREE.Group() };
  const pC = registry.addCity(
    spC,
    10,
    0,
    { lamps: [10, 0, 20, 5], lights: new Float32Array([10, 3, 0, 20, 3, 5]) },
    { active: () => litA },
  );
  activeLand = 'gamma';
  night.value = 1;
  camera.position.set(12, 10, 0);
  registry.bindNearest();
  assert.ok(map.value !== null);
  assert.equal(pC.visible, true);

  litA = false;
  registry.bindNearest();
  assert.equal(map.value, null);
  assert.deepEqual(rect.value.toArray(), [0, 0, 0, 0]);
  assert.equal(pC.visible, false);

  litA = true;
  registry.bindNearest();
  assert.ok(map.value !== null);
  assert.equal(pC.visible, true);
});
