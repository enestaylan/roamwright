import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Group, Matrix4, Vector3 } from 'three';
import { createBrokenBow } from '../rendering/sky/broken-bow.js';
import { createFacetLights } from '../rendering/light/facet-light.js';

test('facets in a ring look out from the middle, their tints by turns', () => {
  const parent = new Group(),
    { mesh } = createFacetLights({ round: { count: 4, out: 5 }, tints: [[1, 0, 0], [0, 1, 0]], parent }), // prettier-ignore
    turned = new Matrix4(),
    at = new Vector3(),
    tint = new Color();
  assert.equal(parent.children[0], mesh);
  assert.equal(mesh.count, 4);
  mesh.getMatrixAt(1, turned);
  at.setFromMatrixPosition(turned);
  assert.ok(Math.abs(at.x - 5) < 1e-6 && Math.abs(at.z) < 1e-6);
  const looks = new Vector3().setFromMatrixColumn(turned, 2);
  assert.ok(Math.abs(looks.x - 1) < 1e-6, 'its light looks outward');
  mesh.getColorAt(3, tint);
  assert.deepEqual(tint.toArray(), [0, 1, 0]);
});

test('the light of a facet goes dark in its hole and at its rim', () => {
  const { mesh } = createFacetLights({ wide: 6, high: 6, hole: 0.4, rim: 2.2 }),
    { position, color } = mesh.geometry.attributes;
  let lit = 0;
  for (let i = 0; i < position.count; i++) {
    const out = Math.hypot(position.getX(i), position.getY(i) * 0.59);
    if (out < 0.4 || out > 2.2) assert.equal(color.getX(i) + color.getY(i) + color.getZ(i), 0);
    else lit = Math.max(lit, color.getX(i));
  }
  assert.ok(lit > 0.3);
});

test('a broken bow spans its arch, has gaps, and fades at both ends', () => {
  const { mesh, update } = createBrokenBow({ radius: 40, wide: 8 }),
    { position, color } = mesh.geometry.attributes;
  let clear = 0,
    thick = 0;
  for (let i = 0; i < position.count; i++) {
    const out = Math.hypot(position.getX(i), position.getY(i) + 3);
    assert.ok(out > 34 && out < 48, `${out} m out`);
    if (color.getW(i) === 0) clear++;
    thick = Math.max(thick, color.getW(i));
  }
  assert.ok(clear > position.count / 4 && thick > 0.3);
  assert.equal(color.getW(0), 0);
  update(9);
  assert.ok(Math.abs(mesh.rotation.z) > 0.05);
  assert.ok(mesh.material.opacity <= 1);
});

test('both let what they hold go', () => {
  for (const made of [createFacetLights(), createBrokenBow()]) {
    let gone = 0;
    made.mesh.geometry.addEventListener('dispose', () => gone++);
    made.mesh.material.addEventListener('dispose', () => gone++);
    made.dispose();
    assert.equal(gone, 2);
  }
});
