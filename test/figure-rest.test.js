import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { restOnSide } from '../motion/people/figure-rest.js';

// A beast standing at its origin: its paws on the ground, a finger's width to each side, its flank a hand's depth out from a
// spine half a metre up. Its points are kept as single precision, so the lift is checked to a micrometre.
const PAW = 0.12,
  FLANK = 0.17,
  SPINE = 0.56,
  ROLL = 1.47,
  NEAR = 1e-6;
const beast = () =>
  new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -PAW,
          0,
          0.3, // a forepaw
          PAW,
          0,
          0.3, // the other
          -FLANK,
          SPINE,
          0, // the flank
          FLANK,
          SPINE,
          0,
          0,
          SPINE + 0.1,
          -0.7, // the tail
        ],
        3,
      ),
    ),
  );

test('a figure on its side rises by what its lowest point needs, read once and kept', () => {
  const mesh = beast(),
    expected = Math.max(PAW * Math.sin(ROLL), FLANK * Math.sin(ROLL) - SPINE * Math.cos(ROLL));
  assert.ok(restOnSide(mesh, ROLL) > 0.11 && restOnSide(mesh, ROLL) < 0.13, `the paw sets the lift: ${restOnSide(mesh, ROLL)}`);
  assert.ok(Math.abs(restOnSide(mesh, ROLL) - expected) < NEAR, 'the lowest point after the roll is on the ground');
  // the other side lays down the same: the beast is alike on both sides
  assert.ok(Math.abs(restOnSide(beast(), -ROLL) - expected) < NEAR);
  // read once: the points change afterwards, the lift is the one that was read
  mesh.geometry.attributes.position.setY(0, SPINE);
  assert.ok(Math.abs(restOnSide(mesh, ROLL) - expected) < NEAR, 'kept for the roll it was read for');
  // and another roll is read anew
  const flat = restOnSide(mesh, Math.PI / 2);
  assert.ok(Math.abs(flat - FLANK) < NEAR, `rolled flat, the flank sets it: ${flat}`);
});

test('a figure whose points keep above the ground on its side rises by nothing, and one without points by nothing', () => {
  const above = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.3, 0, 0.05, 0.4, 0.1], 3)),
  );
  assert.equal(restOnSide(above, ROLL), 0);
  assert.equal(restOnSide(new THREE.Mesh(new THREE.BufferGeometry()), ROLL), 0);
});

test('a released position array preserves a measured lift, and a replacement geometry measures its own lift', () => {
  const mesh = beast();
  const original = restOnSide(mesh, ROLL);
  mesh.geometry.attributes.position.array = null;
  assert.equal(restOnSide(mesh, ROLL), original);
  assert.equal(restOnSide(mesh, -ROLL), 0);
  mesh.geometry = new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array([10, -0.4, 0, 0]), 4), 3, 1),
  );
  assert.ok(Math.abs(restOnSide(mesh, ROLL) - 0.4 * Math.sin(ROLL)) < NEAR);
});
