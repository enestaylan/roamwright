import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPlanarReflection } from '../rendering/mirrors/planar-reflection.js';
import { createMockRenderer, gridSamples, makeUniforms } from './reflection-mock.js';

test('priority boosting uses neutral priority for water whose spec omits it', () => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.25, 3000);
  camera.updateProjectionMatrix();
  const pass = createPlanarReflection({ camera, renderer: createMockRenderer(), scene: new THREE.Scene(), drawnSize: () => [800, 500] });
  const body = pass.registerWater({
    id: 'pond',
    space: 'land',
    level: 0,
    bounds: { minX: -50, maxX: 50, minZ: -70, maxZ: -25 },
    samplePoints: gridSamples(-45, 45, -65, -30, 10),
    patchArea: 100,
    uniforms: makeUniforms(0),
    groundAt: () => 0,
  });
  camera.position.set(0, 11, 12);
  camera.lookAt(0, 3, -48);
  pass.renderMirror({ activeSpace: 'land', frame: 3, boostPriority: true, allowSwitch: true });
  assert.equal(body.scenePriority, 1);
  assert.ok(Number.isFinite(body._lastScore) && body._lastScore > 0);
  assert.equal(pass.mirror.ownerId, 'pond');
  pass.dispose();
});

test("a released space's water bodies are unregistered and another space's stay", () => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.25, 3000);
  const pass = createPlanarReflection({ camera, renderer: createMockRenderer(), scene: new THREE.Scene(), drawnSize: () => [800, 500] });
  const water = (id, space) =>
    pass.registerWater({
      id,
      space,
      level: 0,
      bounds: { minX: -50, maxX: 50, minZ: -70, maxZ: -25 },
      samplePoints: gridSamples(-45, 45, -65, -30, 10),
      patchArea: 100,
      uniforms: makeUniforms(0),
      groundAt: () => 0,
    });
  const kept = water('lake', 'land');
  const left = [water('pool', 'cave'), water('well', 'cave')];
  left[0].uniforms.uReflOn.value = 1;
  assert.equal(pass.unregisterSpaceWaters('cave'), 2);
  assert.equal(left[0].uniforms.uReflOn.value, 0, 'a released body no longer asks for the reflection');
  assert.equal(pass.unregisterSpaceWaters('cave'), 0);
  assert.equal(pass.unregisterWater(kept.id), true, "the other space's water is still registered");
  pass.dispose();
});
