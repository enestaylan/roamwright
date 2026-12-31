import assert from 'node:assert/strict';
import test from 'node:test';
import { fillQuadIndices, indexQuadParts, quadIndices, quadParts } from '../geometry/meshes/quad-parts.js';

const pattern = [0, 1, 2, 1, 3, 2];
const rotate = (list, by) => list.slice(by).concat(list.slice(0, by));
const canonical = triangle => [0, 1, 2].map(i => rotate(triangle, i).join(',')).sort()[0];

test('quad corners preserve both triangle windings and every attribute across cyclic input orders', () => {
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++) {
      const vertices = [...rotate(pattern.slice(0, 3), a), ...rotate(pattern.slice(3), b)];
      const parts = {
        position: Float32Array.from(vertices.flatMap(i => [i, -i, i + 1])),
        color: Uint8Array.from(vertices.flatMap(i => [i, 3 * i, 7 * i, 255])),
        aTag: Float32Array.from(vertices, i => i + 0.25),
      };
      const packed = quadParts(parts);
      assert.equal(packed.position.length, 12);
      for (const [name, array] of Object.entries(parts)) {
        const stride = array.length / 6;
        const corners = Array.from(quadIndices(1), i => packed[name].slice(i * stride, (i + 1) * stride).join('/'));
        const before = vertices.map((_, i) => array.slice(i * stride, (i + 1) * stride).join('/'));
        for (const offset of [0, 3])
          assert.equal(canonical(corners.slice(offset, offset + 3)), canonical(before.slice(offset, offset + 3)));
      }
    }
});

test('pairs and lone triangles keep their order through a mixed list', () => {
  const xyz = values => Float32Array.from(values.flatMap(x => [x, 0, 0]));
  const part = { position: xyz([...pattern, 10, 11, 12, ...pattern.map(i => i + 20)]) };
  const packed = quadParts(part);
  assert.deepEqual(Array.from(packed.position), Array.from(xyz([0, 1, 2, 3, 10, 11, 12, 11, 20, 21, 22, 23])));
  assert.equal(quadIndices(3).length, 18);
});

test('a colour seam is kept as two independent triangles with degenerate neighbours', () => {
  const part = { position: Float32Array.from(pattern.flatMap(i => [i, 0, 0])), color: Uint8Array.of(0, 1, 2, 99, 3, 2) };
  const packed = quadParts(part);
  assert.deepEqual(Array.from(packed.color), [0, 1, 2, 1, 99, 3, 2, 3]);
  assert.deepEqual(Array.from(quadIndices(2)), [0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);
  assert.equal(quadParts({ position: new Float32Array() }).position.length, 0);
});

test('indexed and incomplete triangle lists are rejected', () => {
  assert.throws(() => quadIndices(-1), /face count/);
  assert.throws(() => quadIndices(1.5), /face count/);
  assert.throws(() => quadParts({ position: new Float32Array(9), normal: new Int8Array(4) }), /vertex attributes/);
  assert.throws(() => quadParts({ position: new Float32Array(3) }), /triangle list/);
  assert.throws(() => quadParts({ position: new Float32Array(9), index: Uint16Array.of(0, 1, 2) }), /triangle list/);
});

test('a sign bit on a shared attribute stays with its own triangle', () => {
  const part = { position: Float32Array.from(pattern.flatMap(i => [i, 0, 0])), tag: Float32Array.of(0, 0, 0, -0, 0, 0) };
  const packed = quadParts(part);
  assert.equal(packed.position.length, 24);
  assert.ok(Object.is(packed.tag[4], -0));
});

test('a piece of the face pattern from a later face matches the whole pattern there', () => {
  const whole = quadIndices(7),
    piece = fillQuadIndices(new Uint32Array(3 * 6), 4, 3);
  assert.deepEqual(Array.from(piece), Array.from(whole.subarray(4 * 6)));
});

test('shared quad corners keep a seam, even a signed zero, and leave out the spare half of a triangle', () => {
  const position = Float32Array.from([0, 1, 2, 3, 1, 4, 3, 3].flatMap(i => [i, 0, 0])),
    tag = Float32Array.of(0, 0, 0, 0, -0, 0, 0, 0),
    packed = indexQuadParts({ position, tag });
  assert.deepEqual(packed.index, Uint16Array.of(0, 1, 2, 1, 3, 2, 4, 5, 3));
  assert.ok(Object.is(packed.tag[4], -0));
  assert.throws(() => indexQuadParts(packed), TypeError);
  assert.throws(() => indexQuadParts({ position: position.slice(3) }), TypeError);
  assert.equal(indexQuadParts({ position: new Float32Array() }).index.length, 0);
});

test('shared quad corners leave the last short index for primitive restart', () => {
  const position = new Float32Array(65536 * 3);
  for (let i = 0; i < 65536; i++) position[i * 3] = i;
  const { index } = indexQuadParts({ position });
  assert.ok(index instanceof Uint32Array);
  assert.equal(index.at(-2), 65535);
});
