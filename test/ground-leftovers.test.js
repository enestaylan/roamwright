import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  DEFAULT_FLOWER_LOOKS,
  FARM_BARN_DOORS,
  FIELD_BITS,
  FLOWER_KINDS,
  GeometryBuilder,
  NO_PATH_DISTANCE,
  TUFT_SHAPE,
  buildBarnDoors,
  cragRock,
  createCragLibrary,
  createFieldCoverCache,
  createGrassTuft,
  createNoise,
  createTuftMaterial,
  fallenStone,
  mulberry32,
  packFieldBits,
  packSparsePlain,
  tuftGeometry,
} from '../index.js';

test('cragRock, fallenStone and createCragLibrary build deterministic rock geometries', () => {
  const { fbm, vnoise } = createNoise(13);
  const lib = createCragLibrary({ fbm, vnoise });
  const c0 = lib.crag(0);
  const c1 = lib.crag(1);
  const c2 = lib.crag(2);
  assert.strictEqual(lib.crag(1), c1, 'crag caches by fineness');
  assert.ok(c0.attributes.position.count < c1.attributes.position.count);
  assert.ok(c1.attributes.position.count < c2.attributes.position.count);
  assert.deepEqual(c1.attributes.position.array, cragRock(1, { fbm }).attributes.position.array);
  const s1 = fallenStone(1, 29, { vnoise });
  const s2 = lib.fallenStone(1, 29);
  assert.deepEqual(s1.attributes.position.array, s2.attributes.position.array);
  assert.equal(s1.attributes.color.count, s1.attributes.position.count);
  assert.equal(s1.attributes.color.getX(0), 1);
  // Flat underside clipped at -0.36 for crags and -0.30 for fallen stones.
  for (let i = 0; i < c1.attributes.position.count; i++) assert.ok(c1.attributes.position.getY(i) >= -0.3601);
  for (let i = 0; i < s1.attributes.position.count; i++) assert.ok(s1.attributes.position.getY(i) >= -0.3001);
});

test('tuftGeometry and createGrassTuft build flowering grass geometry and shaders', () => {
  const geo = tuftGeometry({ seed: 101 });
  const expectedVertices = TUFT_SHAPE.blades * 5 + TUFT_SHAPE.stems * TUFT_SHAPE.petals * 4;
  assert.equal(geo.attributes.position.count, expectedVertices);
  assert.equal(geo.attributes.aStem.itemSize, 4);
  assert.equal(geo.attributes.aPetal.itemSize, 4);
  assert.equal(DEFAULT_FLOWER_LOOKS.length, Object.keys(FLOWER_KINDS).length);

  const tuft = createGrassTuft({ seed: 101 });
  const matSingle = tuft.tuftMaterial({ value: new THREE.Vector3() }, { value: 60 });
  const matRinged = createTuftMaterial({ value: new THREE.Vector3() }, { value: 60 });
  // a patch of one ring and a ringed one share one program: the radii come from aReach, or from uR where it is zero
  assert.equal(matSingle.customProgramCacheKey(), 'grass-one-wind-trodden');
  assert.equal(matRinged.customProgramCacheKey(), matSingle.customProgramCacheKey());

  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
    fragmentShader:
      '#include <common>\nvoid main() {\n#include <map_fragment>\n#include <normal_fragment_begin>\n#include <opaque_fragment>\n}',
  };
  matRinged.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('attribute vec2 aReach;'));
  assert.ok(shader.vertexShader.includes('vec2 reach = aReach.y > 0.0 ? aReach : vec2(0.0, uR);'));
  assert.ok(shader.vertexShader.includes('uFlowerA[8]'));
  assert.ok(shader.fragmentShader.includes('vTip'));
  assert.equal(shader.uniforms.uFlowerA.value.length, DEFAULT_FLOWER_LOOKS.length);

  const discs = tuft.pressGrass(2);
  discs[0].set(3, 4, 2);
  assert.equal(tuft.pressedDiscs.uniforms.uPressedCount.value, 2);
  const bush = tuft.clearedInScenes(new THREE.MeshStandardMaterial());
  assert.ok(bush.customProgramCacheKey().length > 0);
  const bushShader = { uniforms: {}, vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}' };
  bush.onBeforeCompile(bushShader);
  assert.ok('uPressedCount' in bushShader.uniforms);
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
