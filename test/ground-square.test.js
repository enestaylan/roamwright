import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SRGB2LIN } from '../math/numbers/color.js';
import { GROUND_GRAIN_METRES, groundSquareArrays, shadeGroundPoints } from '../geometry/land/ground-square-arrays.js';
import {
  GROUND_SQUARE_SLICES,
  deepenSeaFloor,
  groundGeometryFromArrays,
  groundSkirtGeometry,
  groundSkirtGeometryAsync,
  groundSquareGeometry,
  groundSquareGeometryAsync,
  vertexNormalsInSlices,
} from '../geometry/land/ground-square.js';

const heightAt = (x, z) => 2 * Math.sin(x / 31) + Math.cos(z / 17);
const tint = (x, z, h) => [90 + h * 10, 300, -5];
const square = { centerX: 50, centerZ: -20, size: 200, segments: 70, heightAt, tint };
const near = (a, b, tolerance = 1e-5) => Math.abs(a - b) <= tolerance;

test('a ground point takes its height, its grain and its tint in linear colour, clamped', () => {
  const positions = new Float32Array([18, 0, -9, 4, 0, 4]),
    uvs = new Float32Array(4),
    colors = new Float32Array(6);
  shadeGroundPoints(positions, uvs, colors, { from: 0, to: 1, heightAt, tint });
  assert.equal(positions[1], Math.fround(heightAt(18, -9)));
  assert.deepEqual([...uvs], [Math.fround(18 / GROUND_GRAIN_METRES), -1, 0, 0], 'only the points asked for');
  assert.equal(colors[1], Math.fround(SRGB2LIN[255]), 'over 255 is 255');
  assert.equal(colors[2], Math.fround(SRGB2LIN[0]), 'under 0 is 0');
});

test('normals summed in slices are those three.js computes', async () => {
  const geometry = new THREE.PlaneGeometry(10, 10, 12, 12).rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position.array;
  for (let i = 0; i < positions.length; i += 3) positions[i + 1] = heightAt(positions[i] * 7, positions[i + 2] * 7);
  let breaths = 0;
  const normals = await vertexNormalsInSlices(positions, geometry.index.array, async () => breaths++, 50);
  geometry.computeVertexNormals();
  const expected = geometry.attributes.normal.array;
  for (let i = 0; i < normals.length; i++) assert.ok(near(normals[i], expected[i]), `component ${i}`);
  assert.equal(breaths, Math.ceil((12 * 12 * 2) / 50), 'one breath between slices, one before normalising');
});

test('a square of ground is shaped, coloured and lit alike at once and in slices', async () => {
  const atOnce = groundSquareGeometry(square);
  let breaths = 0;
  const inSlices = await groundSquareGeometryAsync({ ...square, breathe: async () => breaths++ });
  assert.ok((71 * 71) / GROUND_SQUARE_SLICES.vertices > 1 && breaths >= 2, 'it breathed');
  for (const name of ['position', 'uv', 'color', 'normal']) {
    const a = atOnce.attributes[name].array,
      b = inSlices.attributes[name].array;
    assert.equal(a.length, b.length, name);
    for (let i = 0; i < a.length; i++) assert.ok(near(a[i], b[i]), `${name} ${i}`);
  }
  const box = new THREE.Box3().setFromBufferAttribute(atOnce.attributes.position);
  assert.deepEqual([box.min.x, box.max.x, box.min.z, box.max.z], [-50, 150, -120, 80], 'centred on its middle');
});

test("a skirt runs the square on to its reach, its first ring on the square's edge with the square's normals", async () => {
  const ground = groundSquareGeometry(square);
  const skirt = groundSkirtGeometry({ ...square, square: ground, reach: 2000 });
  const rim = groundSkirtGeometry({ ...square, reach: 2000 });
  assert.deepEqual(rim.attributes.position.array, skirt.attributes.position.array);
  assert.ok(rim.attributes.normal.array.every(Number.isFinite));
  const box = new THREE.Box3().setFromBufferAttribute(skirt.attributes.position);
  assert.ok(box.max.x >= square.centerX + 2000 && box.min.z <= square.centerZ - 2000, 'out to its reach at least');
  // every vertex of the square's edge is under a point of the skirt with the same normal
  const edgeNormals = new Set();
  const n = ground.attributes.normal,
    p = ground.attributes.position;
  for (let i = 0; i < p.count; i++)
    if (near(Math.abs(p.getX(i) - square.centerX), 100) || near(Math.abs(p.getZ(i) - square.centerZ), 100))
      edgeNormals.add([n.getX(i), n.getY(i), n.getZ(i)].join());
  const skirtNormals = new Set();
  for (let i = 0; i < skirt.attributes.normal.count; i++)
    skirtNormals.add([skirt.attributes.normal.getX(i), skirt.attributes.normal.getY(i), skirt.attributes.normal.getZ(i)].join());
  for (const normal of edgeNormals) assert.ok(skirtNormals.has(normal));
  const inSlices = await groundSkirtGeometryAsync({ ...square, square: ground, reach: 2000, breathe: async () => {} });
  assert.deepEqual(inSlices.attributes.position.array, skirt.attributes.position.array);
});

test('the floor of an open sea goes on down away from its shore, which stays where it was', () => {
  const sea = -4,
    shore = { ...square, heightAt: (x, z) => Math.max(sea - 3, heightAt(x, z) - (z - square.centerZ) * 0.05), reach: 12000 },
    ground = groundSquareGeometry(shore),
    before = groundSkirtGeometry({ ...shore, square: ground }).attributes.position,
    skirt = groundSkirtGeometry({ ...shore, square: ground }),
    after = skirt.attributes.position;
  deepenSeaFloor(skirt, { ...shore, sea });
  let far = 0;
  for (let i = 0; i < after.count; i++) {
    const out = Math.max(Math.abs(after.getX(i) - square.centerX), Math.abs(after.getZ(i) - square.centerZ)) - square.size / 2;
    if (before.getY(i) >= sea || out <= 0)
      assert.equal(after.getY(i), before.getY(i), 'dry land and the edge of the square are not touched');
    else assert.ok(after.getY(i) < sea);
    if (out > 9000 && before.getY(i) < sea - 2) {
      far++;
      assert.ok(after.getY(i) < sea - 100, `${after.getY(i)} at ${out} m`);
    }
  }
  assert.ok(far > 10);
});

test('worker-ready ground arrays wrap back to the exact square and skirt geometries', () => {
  const expectedSquare = groundSquareGeometry(square);
  const expectedSkirt = groundSkirtGeometry({ ...square, square: expectedSquare, reach: 2000 });

  const withoutSkirt = groundSquareArrays(square);
  assert.equal(withoutSkirt.skirt, null);
  const plain = groundGeometryFromArrays(withoutSkirt.square);
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const actual = plain.attributes[name].array,
      expected = expectedSquare.attributes[name].array;
    assert.equal(actual.length, expected.length, `square ${name}`);
    for (let i = 0; i < actual.length; i++) assert.ok(near(actual[i], expected[i], 2e-5), `square ${name} ${i}`);
  }
  assert.deepEqual(plain.index.array, expectedSquare.index.array, 'square index');

  const withSkirt = groundSquareArrays({ ...square, reach: 2000 });
  assert.ok(withSkirt.skirt, 'skirt arrays built when reach exceeds half the size');
  const wrappedSkirt = groundGeometryFromArrays(withSkirt.skirt);
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const actual = wrappedSkirt.attributes[name].array,
      expected = expectedSkirt.attributes[name].array;
    assert.equal(actual.length, expected.length, `skirt ${name}`);
    for (let i = 0; i < actual.length; i++) assert.ok(near(actual[i], expected[i], 2e-5), `skirt ${name} ${i}`);
  }
  assert.deepEqual(wrappedSkirt.index.array, expectedSkirt.index.array, 'skirt index');
});
