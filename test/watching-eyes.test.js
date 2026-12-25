import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { severedHead } from '../geometry/props/remains.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { WATCHING_EYES, createWatchingEyes } from '../rendering/people/watching-eyes.js';

const sink = () => {
  const parts = [];
  return { parts, add: (geometry, colour, matrix) => parts.push({ geometry, colour, matrix: matrix.clone() }) };
};
const irisAt = (mesh, i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16));

test('a severed head lies where it is set, its eyes on its face and looking the way it faces', () => {
  const s = sink(),
    eyes = severedHead(s, createUnitShapes(), { x: 10, y: 2, z: -4, yaw: Math.PI / 2, scale: 1.2 });
  assert.ok(s.parts.length > 12, 'skull, face, hair and braids');
  assert.equal(eyes.length, 2);
  for (const eye of eyes) {
    assert.ok(Math.abs(eye.forward[0] - 1) < 1e-6, 'turned a quarter, the face looks along +x');
    assert.ok(eye.centre[0] > 10 + 0.08, 'the eyes are on the face, before the cut');
    assert.ok(eye.centre[1] > 2 + 0.15 && eye.centre[1] < 2 + 0.25, 'and above the neck, at its scale');
  }
  assert.ok(Math.abs(eyes[0].centre[2] - eyes[1].centre[2]) > 0.06, 'two eyes, apart across the face');
});

test('the irises turn toward what moves before them, no further than their sockets let them', () => {
  const eyes = [{ centre: [0, 0, 0], forward: [0, 0, 1], radius: 0.02 }],
    mesh = createWatchingEyes(eyes),
    ahead = irisAt(mesh, 0);
  assert.ok(ahead.z > 0.015 && Math.abs(ahead.x) < 1e-6, 'straight ahead at first');
  mesh.userData.look(new THREE.Vector3(1, 0, 1));
  const turned = irisAt(mesh, 0);
  assert.ok(turned.x > 0.01 && Math.abs(turned.length() - 0.018) < 1e-4, 'toward the point, on the eyeball');
  mesh.userData.look(new THREE.Vector3(5, 0, 0.1));
  const most = irisAt(mesh, 0).normalize();
  assert.ok(Math.abs(Math.acos(most.z) - WATCHING_EYES.reach) < 1e-3, 'held at the edge of its reach');
  mesh.userData.look(new THREE.Vector3(0, 0, -5));
  assert.ok(irisAt(mesh, 0).normalize().distanceTo(most) < 1e-6, 'a point behind it leaves it as it was');
});
