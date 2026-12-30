import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { cardOnly } from '../geometry/rooms/card-only.js';

test('cardOnly keeps the bounds and lets every array go once uploaded', () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  g.setIndex([0, 1, 2]);
  assert.equal(cardOnly(g), g);
  assert.ok(g.boundingSphere.radius > 0);
  for (const attribute of [g.index, g.attributes.position, g.attributes.uv]) {
    const bytes = attribute.array.byteLength;
    attribute.onUploadCallback.call(attribute); // what the renderer does after the upload
    assert.equal(attribute.array, null);
    assert.equal(attribute.bytes, bytes);
  }
});

test('arrays that nobody else holds give their memory back at once, and only those', () => {
  const [own, shared] = [new THREE.BoxGeometry(1, 1, 1), new THREE.BoxGeometry(1, 1, 1)],
    [ownArray, sharedArray] = [own, shared].map(({ attributes }) => attributes.position.array),
    part = new Float32Array(new ArrayBuffer(400), 40, 72); // (one buffer for several)
  own.attributes.normal = new THREE.BufferAttribute(part, 3);
  cardOnly(own, { isOwn: true });
  cardOnly(shared);
  for (const { attributes } of [own, shared]) for (const attribute of Object.values(attributes)) attribute.onUploadCallback();
  assert.equal(own.attributes.position.array, null);
  assert.equal(own.attributes.position.count, 24);
  assert.equal(ownArray.length, 0);
  assert.deepEqual([sharedArray.length, part.length], [72, 72]);
});
