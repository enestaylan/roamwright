// What is no board and still in the way of an arm: a trunk, a boulder, a post, a floor.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { solidsInTriangles } from '../geometry/rooms/solid-tops.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const near = (a, b, by) => assert.ok(Math.abs(a - b) < by, `${a} and not ${b}`),
  trianglesOf = (geometry, place) => [
    ...(geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(place).attributes.position.array,
  ],
  placed = (x, y, z, turns = [0, 0, 0]) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turns)),
      new THREE.Vector3(1, 1, 1),
    ),
  found = triangles => atOnce(solidsInTriangles(Float64Array.from(triangles), () => 2));

test('a fallen trunk is told of along its whole length, at its height, turned as it lies', () => {
  const tops = found(trianglesOf(new THREE.CylinderGeometry(0.3, 0.3, 4, 12), placed(5, 2.3, -3, [0, 0.7, Math.PI / 2])));
  assert.equal(tops.length, 7);
  for (const it of tops) {
    near(it.top, 2.55, 0.05);
    near(it.under, 2, 0.01);
    assert.ok(it.hz > 0.25 && it.hz <= 0.3 + 1e-6, `${it.hz}`);
    near(Math.abs(it.c * Math.cos(0.7) + it.s * Math.sin(0.7)), 1, 0.01);
  }
  const ends = tops.map(it => Math.hypot(it.x - 5, it.z + 3) + it.hx);
  near(Math.max(...ends), 2, 0.01);
});

test('one that lies with its end up is higher there', () => {
  const tops = found(trianglesOf(new THREE.CylinderGeometry(0.2, 0.2, 3, 12), placed(0, 2.55, 0, [0, 0, Math.PI / 2 - 0.2])))
    .map(it => it.top)
    .sort((a, b) => a - b);
  assert.ok(tops.at(-1) - tops[0] > 0.3, `${tops}`);
});

test('a boulder has a top; a post, a floor, a lamp that hangs and a hollow have none', () => {
  const boulder = new THREE.IcosahedronGeometry(0.5, 1);
  assert.ok(found(trianglesOf(boulder, placed(1, 2.3, 1))).length >= 1);
  assert.equal(found(trianglesOf(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), placed(0, 2.5, 0))).length, 0);
  assert.equal(found(trianglesOf(new THREE.BoxGeometry(20, 0.1, 20), placed(0, 2, 0))).length, 0);
  assert.equal(found(trianglesOf(boulder, placed(0, 3.4, 0))).length, 0);
});

test('two things that touch nowhere are told of apart', () => {
  const one = new THREE.IcosahedronGeometry(0.4, 1),
    tops = found([...trianglesOf(one, placed(0, 2.2, 0)), ...trianglesOf(one, placed(3, 2.2, 0))]);
  assert.ok(tops.some(it => Math.abs(it.x) < 0.5) && tops.some(it => Math.abs(it.x - 3) < 0.5));
});
