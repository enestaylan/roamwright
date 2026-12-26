import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { letGo, roomier } from '../math/numbers/array-room.js';

test('an array that outgrows its room hands its memory back at once', () => {
  const small = Float32Array.of(1, 2, 3),
    large = roomier(small, 6);
  assert.deepEqual([...large], [1, 2, 3, 0, 0, 0]);
  assert.equal(small.byteLength, 0);
  assert.deepEqual([...roomier(large, 2)], [1, 2]);
});

test('an empty array and a part of a larger buffer are left alone', () => {
  const none = new Float32Array(0),
    whole = Float32Array.of(1, 2, 3, 4),
    part = whole.subarray(1, 3);
  assert.equal(roomier(none, 2).length, 2);
  assert.equal(roomier(none, 2).length, 2, 'the empty one may be shared');
  assert.deepEqual([...roomier(part, 3)], [2, 3, 0]);
  letGo(part, null, undefined, none);
  assert.deepEqual([...whole], [1, 2, 3, 4]);
  letGo(whole);
  assert.equal(whole.length, 0);
});

test('a builder holds one set of arrays as it grows and none once it is released', () => {
  const builder = new GeometryBuilder(),
    first = builder.box(0, 0, 0, 1, 1, 1, [1, 1, 1]).positions;
  for (let i = 0; i < 60; i++) builder.box(i, 0, 0, 1, 1, 1, [0.5, 0.5, 0.5]);
  assert.equal(first.byteLength, 0);
  const { position } = builder.parts(true),
    held = builder.positions;
  builder.release();
  assert.equal(held.byteLength, 0);
  assert.equal(position.length, builder.count + 61 * 36 * 3, 'what was handed out stands');
});
