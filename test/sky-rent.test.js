import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Vector3 } from 'three';
import { createSkyRent, RENT_ARMS, RENT_FLAMES, SKY_RENT_LOOK } from '../rendering/sky/sky-rent.js';

test('createSkyRent is one sheet, larger than its hole by its reach, that blends into the air', () => {
  const parent = new Group(),
    { mesh } = createSkyRent({ width: 40, height: 20, reach: 2, parent });
  assert.equal(parent.children[0], mesh);
  mesh.geometry.computeBoundingBox();
  const size = mesh.geometry.boundingBox.getSize(new Vector3());
  assert.deepEqual([size.x, size.y], [80, 40]);
  assert.equal(mesh.material.transparent, true);
  assert.equal(mesh.material.depthWrite, false);
  assert.deepEqual(mesh.material.uniforms.uHalf.value.toArray(), [20, 10]);
});

test('its light never ends with the sheet, whatever it is told', () => {
  const { mesh } = createSkyRent({ width: 10, height: 10, reach: 0.4 });
  assert.ok(mesh.material.uniforms.uReach.value > 1);
});

test('every word of its look reaches the shader, and the rest keep their default', () => {
  const { mesh } = createSkyRent({ width: 30, height: 12, ragged: 0.9, taper: 0.1, depth: 0.5, edge: [1, 0.2, 0.1] }),
    { uRagged, uTaper, uDepth, uEdge, uSwirl } = mesh.material.uniforms;
  assert.equal(uRagged.value, 0.9);
  assert.equal(uTaper.value, 0.1);
  assert.equal(uDepth.value, 6, 'metres: a share of its smaller side');
  assert.deepEqual(uEdge.value.toArray(), [1, 0.2, 0.1]);
  assert.equal(uSwirl.value, SKY_RENT_LOOK.swirl);
});

test('it drifts with the clock at its pace, tears open and heals', () => {
  const { mesh, update } = createSkyRent({ pace: 2 }),
    { uTime, uOpen } = mesh.material.uniforms;
  update(3);
  assert.deepEqual([uTime.value, uOpen.value, mesh.visible], [6, 1, true]);
  update(4, 0.25);
  assert.equal(uOpen.value, 0.25);
  update(5, 0);
  assert.equal(mesh.visible, false, 'a rent that is shut is not drawn');
});

test('dispose lets its sheet and its material go', () => {
  const { mesh, dispose } = createSkyRent();
  let gone = 0;
  mesh.geometry.addEventListener('dispose', () => gone++);
  mesh.material.addEventListener('dispose', () => gone++);
  dispose();
  assert.equal(gone, 2);
});

test('it burns and storms only when told, and a rent that does neither is drawn by the program it always was', () => {
  const plain = createSkyRent().mesh.material,
    wound = createSkyRent({ flames: { high: 0.4 }, arms: { count: 6.6, wind: 3 } }).mesh.material;
  assert.deepEqual(plain.defines, {});
  assert.equal(plain.uniforms.uLick, undefined);
  assert.deepEqual(wound.defines, { FLAMES: 1, ARMS: '7.0' }, 'whole arms, or they would not meet');
  assert.deepEqual(wound.uniforms.uLick.value.toArray(), [0.4, RENT_FLAMES.close, RENT_FLAMES.pace]);
  assert.deepEqual(wound.uniforms.uWind.value.toArray(), [3, RENT_ARMS.thin, RENT_ARMS.pace]);
});
