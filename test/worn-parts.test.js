import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LEVEL_SIDE, UPRIGHT_SIDE } from '../geometry/meshes/worn-sides.js';
import { SHORT, wornParts, wornQuads } from '../geometry/meshes/worn-parts.js';

const bytes = array => Int8Array.from(array, v => Math.round(v * 127));
const partsOf = geometry => ({ position: geometry.attributes.position.array, normal: bytes(geometry.attributes.normal.array) });
const boxParts = () => partsOf(new THREE.BoxGeometry(1, 2, 1).toNonIndexed());
const marksOf = ({ normal, position }) => {
  const size = (normal.length / position.length) * 3;
  return Array.from({ length: position.length / 3 }, (_, i) =>
    Math.round((1 - Math.hypot(...normal.subarray(i * size, i * size + 3)) / 127) / SHORT),
  );
};

test('the corners of a box say that all its edges are worn, and still face the same way', () => {
  const parts = boxParts(),
    packed = wornQuads(parts);
  assert.equal(packed.position.length / 3, 24);
  assert.deepEqual(marksOf(packed), new Array(24).fill(3));
  for (let i = 0; i < 24; i++) assert.equal(packed.normal.slice(i * 3, i * 3 + 3).filter(Boolean).length, 1);
  assert.deepEqual(marksOf(parts), new Array(36).fill(0)); // what it was made of is left alone
});

test('a round thing keeps its shared corners, and only its rims get their own', () => {
  const pole = new THREE.CylinderGeometry(0.2, 0.2, 2, 24),
    parts = { ...partsOf(pole), index: pole.index.array },
    worn = wornParts(parts);
  assert.equal(worn.index.length, parts.index.length);
  // drawn as before: the same triangles, in the same places
  const places = ({ position, index }) =>
    Array.from(index, i => position.slice(i * 3, i * 3 + 3).join())
      .sort()
      .join(';');
  assert.equal(places(worn), places(parts));
  const smooth = new THREE.SphereGeometry(1, 24, 16),
    ball = { ...partsOf(smooth), index: smooth.index.array };
  assert.ok(wornParts(ball).position.length <= ball.position.length + 9);
  assert.ok(marksOf(wornParts(ball)).every(mark => mark === 0));
});

test('a mesh without shared corners is given an index', () => {
  const { position, index } = wornParts({ ...boxParts(), sphere: undefined });
  assert.equal(position.length / 3, 24);
  assert.equal(index.length, 36);
});

test('a box is worn as well where its builder holds shapes with shared corners too', () => {
  const pole = new THREE.CylinderGeometry(0.2, 0.2, 2, 24).translate(5, 0, 0),
    [box, round] = [boxParts(), partsOf(pole)],
    count = box.position.length / 3,
    both = Object.fromEntries(Object.keys(round).map(name => [name, Float32Array.from([...box[name], ...round[name]])])),
    index = Uint16Array.from([...Array(count).keys(), ...Array.from(pole.index.array, corner => corner + count)]);
  const { position, normal } = wornParts({ ...both, index });
  assert.deepEqual([...marksOf({ position, normal }).slice(0, 24)], new Array(24).fill(LEVEL_SIDE | UPRIGHT_SIDE));
});
