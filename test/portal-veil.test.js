import assert from 'node:assert/strict';
import test from 'node:test';
import { archHalfWidth, portalVeilArrays } from '../geometry/rooms/portal-veil.js';
import { createPortalVeil } from '../rendering/effects/portal-veil.js';

test('archHalfWidth is the jambs’ half-width up to the springing line, then a semicircle closing at the crown', () => {
  assert.equal(archHalfWidth(0, 4, 6), 2);
  assert.equal(archHalfWidth(4, 4, 6), 2);
  assert.ok(Math.abs(archHalfWidth(5, 4, 6) - Math.sqrt(3)) < 1e-9);
  assert.equal(archHalfWidth(6, 4, 6), 0);
});

test('portalVeilArrays lays rows from the threshold to the crown inside the arch, with every triangle indexed', () => {
  const { position, uv, index } = portalVeilArrays({ width: 4, height: 6, across: 8, up: 12 });
  assert.equal(position.length, 9 * 13 * 3);
  assert.equal(uv.length, 9 * 13 * 2);
  assert.equal(index.length, 8 * 12 * 6);
  let top = 0;
  for (let k = 0; k < position.length; k += 3) {
    const x = position[k],
      y = position[k + 1];
    top = Math.max(top, y);
    assert.ok(Math.abs(x) <= archHalfWidth(y, 4, 6) + 1e-6, 'every vertex lies within the opening');
  }
  assert.ok(Math.abs(top - 6) < 1e-6);
  for (const i of index) assert.ok(i < 9 * 13);
});

test('createPortalVeil makes a transparent veil that turns with the clock and dims with the light', () => {
  const veil = createPortalVeil({ width: 8, height: 12 });
  assert.equal(veil.mesh.material.transparent, true);
  veil.update(3, 0.4);
  assert.equal(veil.mesh.material.uniforms.uTime.value, 3);
  assert.equal(veil.mesh.material.uniforms.uLight.value, 0.4);
  assert.equal(veil.mesh.material.uniforms.uAspect.value, 1.5);
  veil.dispose();
});

test('createPortalVeil of water stands in metres: its height and half-width given to the shader, its own program', () => {
  const mist = createPortalVeil({ width: 2, height: 3.6 }),
    water = createPortalVeil({ kind: 'water', width: 2, height: 3.6, flow: 0.1 });
  assert.equal(water.mesh.material.uniforms.uHeight.value, 3.6);
  assert.equal(water.mesh.material.uniforms.uHalf.value, 1);
  assert.equal(water.mesh.material.uniforms.uFlow.value, 0.1);
  assert.equal(water.mesh.material.uniforms.uTurn, undefined);
  assert.notEqual(water.mesh.material.fragmentShader, mist.mesh.material.fragmentShader);
  assert.equal(water.mesh.material.transparent, true);
  water.update(2, 0.5);
  assert.equal(water.mesh.material.uniforms.uLight.value, 0.5);
  mist.dispose();
  water.dispose();
});
