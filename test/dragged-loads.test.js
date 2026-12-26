import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDraggedLoads, undersideOf } from '../rendering/props/dragged-loads.js';

const slope = (x, z) => 0.1 * z,
  lowest = mesh => {
    const at = new THREE.Vector3(),
      { position } = mesh.geometry.attributes;
    let least = Infinity;
    mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < position.count; i++) least = Math.min(least, at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).y);
    return least;
  };

test('a load lies on the ground under it as it rocks, on a puller of any size', () => {
  const puller = new THREE.Group(),
    log = new THREE.BoxGeometry(0.4, 0.6, 0.02).translate(0, 5, 0),
    { loads, drag } = createDraggedLoads({
      parent: puller,
      geometry: log,
      material: new THREE.MeshBasicMaterial(),
      aside: 0.5,
      trail: 0.4,
    }),
    at = new THREE.Vector3(),
    rolls = new Set();
  puller.scale.setScalar(1.2);
  for (let i = 0; i < 60; i++) {
    puller.position.set(0, slope(0, i * 0.1), i * 0.1);
    drag(0, i * 0.1, slope);
    for (const load of loads) {
      load.getWorldPosition(at);
      assert.ok(Math.abs(lowest(load) - slope(at.x, at.z)) < 0.005, `step ${i}`);
    }
    rolls.add(loads[0].rotation.z.toFixed(2));
  }
  assert.ok(rolls.size > 10, 'it rocks with the way it has come');
  assert.ok(loads[1].position.z < loads[0].position.z && loads[0].position.x < 0 && loads[1].position.x > 0);
});

test('whoever is set down elsewhere has dragged nothing there, and one who stands still does not rock', () => {
  const puller = new THREE.Group(),
    { loads, drag, dispose } = createDraggedLoads({ parent: puller, geometry: new THREE.BoxGeometry(), material: null, many: 1 });
  drag(0, 0, () => 0);
  drag(1, 0, () => 0);
  const { z } = loads[0].rotation;
  assert.notEqual(z, 0);
  drag(100, 0, () => 0);
  drag(100, 0, () => 0);
  assert.equal(loads[0].rotation.z, z);
  dispose();
  assert.equal(puller.children.length, 0);
});

test('the underside of a box is its two lower corners', () => {
  const corners = undersideOf(new THREE.BoxGeometry(2, 1, 1), 0.5);
  assert.deepEqual(corners.map(([x, y]) => [Math.sign(x), y]).sort(), [
    [-1, -0.5],
    [1, -0.5],
  ]);
});
