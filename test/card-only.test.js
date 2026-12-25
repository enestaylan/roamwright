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
