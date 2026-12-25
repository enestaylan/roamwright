import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WAITS, readBack } from '../rendering/gpu/buffer-read-back.js';
import { holdBufferRule } from './fake-gl.js';

/** A card that does what it is told some frames later: `come()` lets it catch up. */
function lateCard(bytes) {
  const gl = {
    ARRAY_BUFFER: 1,
    ELEMENT_ARRAY_BUFFER: 2,
    COPY_READ_BUFFER: 3,
    COPY_WRITE_BUFFER: 4,
    SIGNALED: 9,
    BUFFER_SIZE: 10,
    buffers: 0,
    syncs: 0,
    stalls: 0,
  };
  const bound = new Map();
  let behind = false;
  Object.assign(gl, {
    ARRAY_BUFFER_BINDING: 'b1',
    ELEMENT_ARRAY_BUFFER_BINDING: 'b2',
    COPY_READ_BUFFER_BINDING: 'b3',
    VERTEX_ARRAY_BINDING: 'array',
    bound,
    source: { bytes },
    come: () => (behind = false),
    bindBuffer: (target, buffer) => bound.set(`b${target}`, buffer),
    bindVertexArray: array => bound.set('array', array),
    getParameter: name => bound.get(name) ?? null,
    getBufferParameter: target => bound.get(`b${target}`).bytes.length,
    createBuffer: () => (gl.buffers++, { copy: true }),
    deleteBuffer: () => gl.buffers--,
    bufferData: (target, size) => (bound.get(`b${target}`).bytes = new Uint8Array(size)),
    copyBufferSubData(read, write, from, to, size) {
      bound.get(`b${write}`).bytes.set(bound.get(`b${read}`).bytes.subarray(from, from + size), to);
      behind = true;
    },
    fenceSync: () => (gl.syncs++, {}),
    deleteSync: () => gl.syncs--,
    getSyncParameter: () => (behind ? 0 : gl.SIGNALED),
    flush() {},
    getBufferSubData(target, from, out) {
      const { copy, bytes: held } = bound.get(`b${target}`);
      if (!copy || behind) gl.stalls++;
      new Uint8Array(out.buffer).set(held.subarray(from, from + out.byteLength));
    },
  });
  return holdBufferRule(gl);
}

const numbers = Float32Array.of(1, 2, 3, 4, 5, 6),
  raw = new Uint8Array(numbers.buffer);

test('a buffer is read when the card has come to it, and holds nothing up', () => {
  for (const isIndex of [false, true]) {
    const gl = lateCard(raw),
      theirs = { 1: { bytes: raw }, 2: { bytes: raw }, 3: { bytes: raw } },
      reading = readBack(gl, gl.source, { from: 8, bytes: 12, Typed: Float32Array, isIndex });
    for (const target of [1, 2, 3]) gl.bindBuffer(target, theirs[target]);
    gl.bindVertexArray('theirs');
    for (let frame = 0; frame < 5; frame++) assert.deepEqual(reading.next(false), { value: WAITS, done: false });
    gl.come();
    const { value, done } = reading.next(false);
    assert.ok(done);
    assert.deepEqual([...value], [3, 4, 5]);
    assert.deepEqual([gl.stalls, gl.buffers, gl.syncs], [0, 0, 0]);
    assert.deepEqual(
      ['b1', 'b2', 'b3', 'array'].map(name => gl.bound.get(name)),
      [theirs[1], theirs[2], theirs[3], 'theirs'],
    );
  }
});

test('whoever is in a hurry has it at once, and one who gives up leaves nothing on the card', () => {
  const gl = lateCard(raw),
    hurried = readBack(gl, gl.source, { from: 0, bytes: 8, Typed: Float32Array });
  hurried.next(true);
  assert.deepEqual([...hurried.next(true).value], [1, 2]);
  const late = readBack(gl, gl.source, { from: 0, bytes: 8, Typed: Float32Array });
  late.next(false);
  late.next(false);
  assert.deepEqual([...late.next(true).value], [1, 2]);
  const left = readBack(gl, gl.source, { from: 0, bytes: 8, Typed: Float32Array });
  left.next(false);
  left.next(false);
  left.return();
  assert.deepEqual([gl.buffers, gl.syncs], [0, 0]);
  assert.equal(readBack(gl, gl.source, { from: 20, bytes: 8, Typed: Float32Array }).next(false).value, null, 'past its end');
});
