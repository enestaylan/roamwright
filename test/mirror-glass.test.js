import assert from 'node:assert/strict';
import test from 'node:test';
import { createMirrorGlass, MIRROR_GLASS_LOOK } from '../rendering/mirrors/mirror-glass.js';

test('createMirrorGlass makes one opaque glass that knows the room box it shows and dims with the light', () => {
  const glass = createMirrorGlass({ width: 1.2, height: 2, min: [-4, 0, -5], max: [4, 3.5, 5], wall: [0.4, 0.3, 0.2] });
  const { uniforms } = glass.mesh.material;
  assert.deepEqual(uniforms.uMin.value.toArray(), [-4, 0, -5]);
  assert.deepEqual(uniforms.uMax.value.toArray(), [4, 3.5, 5]);
  assert.deepEqual(uniforms.uWall.value.toArray(), [0.4, 0.3, 0.2]);
  assert.deepEqual(uniforms.uFloor.value.toArray(), [...MIRROR_GLASS_LOOK.floor]);
  assert.equal(glass.mesh.material.transparent, false);
  glass.mesh.geometry.computeBoundingBox();
  assert.ok(Math.abs(glass.mesh.geometry.boundingBox.max.y - 1) < 1e-9);
  glass.update(0.5);
  assert.equal(uniforms.uLight.value, 0.5);
  glass.dispose();
});
