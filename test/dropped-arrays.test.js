/** What a shape says of itself once the page has let go of its numbers. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { numbersOf } from '../geometry/meshes/dropped-arrays.js';
import { keepArrays } from '../geometry/meshes/geometry-view.js';
import { cardOnly } from '../geometry/rooms/card-only.js';
import { createPerson } from '../rendering/people/person.js';

const drawn = geometry => {
    for (const attribute of [geometry.index, ...Object.values(geometry.attributes)]) (attribute.data ?? attribute).onUploadCallback();
    return geometry;
  },
  box = () => new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)),
  clear = /24 corners of 3 numbers each, (read|written) after the page let go of them.*keepArrays/;

test('a dropped shape names itself and the way to keep it, to a ray, a copy, a baked matrix and a reader of the array', () => {
  const mesh = box(),
    ray = new THREE.Raycaster(new THREE.Vector3(0.2, 0.1, 9), new THREE.Vector3(0, 0, -1)),
    { position } = mesh.geometry.attributes;
  assert.equal(numbersOf(position), position.array);
  drawn(cardOnly(mesh.geometry));
  assert.throws(() => ray.intersectObject(mesh), /36 corners of 1 numbers each, read after/); // its index is asked first
  assert.throws(() => position.getX(0), clear);
  assert.throws(() => position.setXYZ(0, 1, 2, 3), clear);
  assert.throws(() => mesh.geometry.clone(), /after the page let go/);
  assert.throws(() => position.applyMatrix4(new THREE.Matrix4()), clear);
  assert.throws(() => numbersOf(position), clear);
});

test('a mesh told to keep its arrays is read and changed after it was drawn', () => {
  const mesh = keepArrays(box());
  drawn(cardOnly(mesh.geometry));
  assert.equal(new THREE.Raycaster(new THREE.Vector3(0.2, 0.1, 9), new THREE.Vector3(0, 0, -1)).intersectObject(mesh)[0].point.z, 1);
  mesh.geometry.attributes.position.setX(0, 5);
  assert.equal(mesh.geometry.attributes.position.getX(0), 5);
});

test('a change to a dropped array is told once, for it would never be drawn', t => {
  const told = t.mock.method(console, 'error', () => {}),
    { position } = drawn(cardOnly(box().geometry)).attributes;
  position.needsUpdate = position.needsUpdate = true;
  assert.equal(told.mock.callCount(), 1);
  assert.match(told.mock.calls[0].arguments[0], /marked as changed/);
});

test('the rest of a person’s hands is the same whether it is asked before they were first drawn or after', () => {
  const [before, after] = [0, 1].map(() => createPerson({ seed: 5, build: 1.3 }).figure),
    { habits } = before;
  drawn(after.hi.geometry);
  assert.deepEqual(after.habits, habits);
});
