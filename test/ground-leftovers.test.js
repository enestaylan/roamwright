import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  FARM_BARN_DOORS,
  FIELD_BITS,
  GeometryBuilder,
  NO_PATH_DISTANCE,
  buildBarnDoors,
  cragRock,
  createCragLibrary,
  createFieldCoverCache,
  createNoise,
  fallenStone,
  mulberry32,
  packFieldBits,
  packSparsePlain,
} from '../index.js';

test('cragRock, fallenStone and createCragLibrary build deterministic rock geometries', () => {
  const lib = createCragLibrary();
  const c0 = lib.crag(0);
  const c1 = lib.crag(1);
  const c2 = lib.crag(2);
  assert.strictEqual(lib.crag(1), c1, 'crag caches by fineness');
  assert.ok(c0.attributes.position.count < c1.attributes.position.count);
  assert.ok(c1.attributes.position.count < c2.attributes.position.count);
  assert.deepEqual(c1.attributes.position.array, cragRock(1).attributes.position.array);
  const s1 = fallenStone(1, 29);
  const s2 = lib.fallenStone(1, 29);
  assert.deepEqual(s1.attributes.position.array, s2.attributes.position.array);
  assert.equal(s1.attributes.color.count, s1.attributes.position.count);
  // a stone's own colour is a grey, light enough to take a tint, and palest where a corner was struck off it
  const { array } = s1.attributes.color;
  for (let i = 0; i < array.length; i += 3) assert.ok(array[i] > 0.6 && array[i] < 1.35 && array[i] === array[i + 1]);
  // Flat underside clipped at -0.36 for crags and -0.30 for fallen stones.
  for (let i = 0; i < c1.attributes.position.count; i++) assert.ok(c1.attributes.position.getY(i) >= -0.3601);
  for (let i = 0; i < s1.attributes.position.count; i++) assert.ok(s1.attributes.position.getY(i) >= -0.3001);
});

test('packFieldBits, packSparsePlain and createFieldCoverCache pack and query grass maps', () => {
  const width = 4;
  const height = 4;
  const data = new Uint8Array(width * height * 4);
  const lots = new Uint8Array(width * height * 4);
  // Pixel 5: track (>45), crop (>100), worked (>127), use = round(126/42) = 3.
  data[5 * 4 + 1] = 126;
  data[5 * 4 + 2] = 60;
  data[5 * 4 + 3] = 150;
  lots[5 * 4 + 2] = 200;
  const bits = packFieldBits({ data, lots, width, height });
  assert.equal(bits[5], FIELD_BITS.track | FIELD_BITS.crop | FIELD_BITS.worked | (3 << FIELD_BITS.useShift));
  assert.equal(bits[0], 0);

  const stride = 6;
  const cover = new Uint8Array(stride * stride * 2);
  const track = new Float32Array(stride * stride).fill(NO_PATH_DISTANCE);
  const wash = new Float32Array(stride * stride).fill(NO_PATH_DISTANCE);
  cover[(2 * stride + 3) * 2] = 180;
  track[4 * stride + 1] = 3.5;
  const sparse = packSparsePlain({ stride, cover, track, wash });
  assert.equal(sparse.i0, 1);
  assert.equal(sparse.j0, 2);
  assert.equal(sparse.w, 3);
  assert.equal(sparse.h, 3);

  const cache = createFieldCoverCache({
    stride,
    fieldPixel: (x, z) => (x === 1 && z === 1 ? 5 * 4 : -1),
  });
  cache.keep({ fields: { data, lots, width, height }, cover, track, wash });
  assert.equal(cache.fieldSpot(1, 1), bits[5]);
  assert.equal(cache.fieldSpot(9, 9), 0);
  const out = [0, 0, 0];
  cache.plainAt(2 * stride + 3, out);
  assert.deepEqual(out, [180, NO_PATH_DISTANCE, NO_PATH_DISTANCE]);
  cache.plainAt(4 * stride + 1, out);
  assert.deepEqual(out, [0, 3.5, NO_PATH_DISTANCE]);
  cache.plainAt(0, out);
  assert.deepEqual(out, [0, NO_PATH_DISTANCE, NO_PATH_DISTANCE]);
});

test('buildBarnDoors builds vertical planks, jambs, diagonal braces and lintel', () => {
  const b1 = new GeometryBuilder();
  const b2 = new GeometryBuilder();
  buildBarnDoors(b1, mulberry32(7), { depth: 5.9 });
  buildBarnDoors(b2, mulberry32(7), { depth: 5.9 });
  // 14 planks + 2 jambs + 2 braces + 1 lintel = 19 boxes = 19 * 36 vertices * 3 floats.
  assert.equal(b1.count, (FARM_BARN_DOORS.planks + 5) * 36 * 3);
  assert.deepEqual(b1.parts(false).position, b2.parts(false).position);
});
