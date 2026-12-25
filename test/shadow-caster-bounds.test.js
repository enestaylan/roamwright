import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createShadowCasterCulling } from '../rendering/shadows/shadow-caster-bounds.js';

test('a disjoint batch follows its live instances, parent and directional shadow camera', () => {
  const light = new THREE.DirectionalLight();
  light.position.set(0, 0, 10);
  light.updateMatrixWorld();
  light.shadow.updateMatrices(light);
  const frustum = light.shadow.getFrustum(),
    toggle = createShadowCasterCulling(light);
  const geometry = new THREE.BoxGeometry(),
    batch = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial(), 2);
  geometry.computeBoundingBox();
  const at = new THREE.Matrix4();
  batch.setMatrixAt(0, at.makeTranslation(-12, 0, 0));
  batch.setMatrixAt(1, at.makeTranslation(12, 0, 0));
  const native = frustum.intersectsObject;
  assert.equal(frustum.intersectsObject(batch), true);
  assert.equal(createShadowCasterCulling(light), toggle);
  toggle(true);
  toggle(true);
  assert.equal(frustum.intersectsObject(batch), false);
  batch.setMatrixAt(1, at.makeTranslation(5.4, 0, 0));
  assert.equal(frustum.intersectsObject(batch), true, 'a box touching the edge still casts');
  batch.setMatrixAt(1, at.makeTranslation(12, 0, 0));
  batch.position.x = 12;
  batch.updateMatrixWorld();
  assert.equal(frustum.intersectsObject(batch), true);
  batch.position.x = 0;
  batch.updateMatrixWorld();
  light.position.x = light.target.position.x = 12;
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
  light.shadow.updateMatrices(light);
  assert.equal(frustum.intersectsObject(batch), true);
  toggle(false);
  assert.equal(frustum.intersectsObject, native);
});

test('an elongated mesh keeps native shadow selection if its vertices can deform', () => {
  const light = new THREE.DirectionalLight();
  light.position.set(0, 0, 10);
  light.updateMatrixWorld();
  light.shadow.updateMatrices(light);
  const f = light.shadow.getFrustum(),
    toggle = createShadowCasterCulling(light);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(100, 1, 1), new THREE.MeshStandardMaterial());
  mesh.position.y = 8;
  mesh.updateMatrixWorld();
  mesh.geometry.computeBoundingBox();
  assert.ok(f.intersectsObject(mesh));
  toggle(true);
  assert.equal(f.intersectsObject(mesh), false);
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial();
  mesh.customDepthMaterial.onBeforeCompile = () => {};
  assert.ok(f.intersectsObject(mesh));
  mesh.customDepthMaterial = undefined;
  mesh.material.displacementMap = new THREE.Texture();
  assert.ok(f.intersectsObject(mesh));
  mesh.material.displacementMap = null;
  mesh.geometry.boundingBox = null;
  assert.ok(f.intersectsObject(mesh));
  toggle(false);
});
