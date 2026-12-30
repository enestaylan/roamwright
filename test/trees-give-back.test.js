// A world that says nothing of memory: the arrays of its trees are given back once the card has them, though it holds what they were grown from.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry } from 'three';
import { allCardOnly } from '../geometry/rooms/card-only.js';

const shape = position => new BufferGeometry().setAttribute('position', new BufferAttribute(position, 3)),
  draw = geometry => geometry.attributes.position.onUploadCallback();

test('what one shape alone has gives its memory back, though the world still holds it; what two have stays until both are drawn', () => {
  const [own, shared] = [new Float32Array(9).fill(1), new Float32Array(9).fill(1)],
    shapes = [shape(own), shape(shared), shape(shared)];
  allCardOnly(shapes);
  draw(shapes[0]);
  assert.equal(own.length, 0);
  draw(shapes[1]);
  assert.equal(shared.length, 9);
  assert.equal(shapes[2].attributes.position.array, shared);
});
