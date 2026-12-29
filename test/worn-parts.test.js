import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LEVEL_SIDE, UPRIGHT_SIDE } from '../geometry/meshes/worn-sides.js';
import { SHORT, wornParts, wornQuads } from '../geometry/meshes/worn-parts.js';
import { mulberry32 } from '../math/numbers/random.js';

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
    both = Object.fromEntries(Object.keys(round).map(name => [name, box[name].constructor.from([...box[name], ...round[name]])])),
    index = Uint16Array.from([...Array(count).keys(), ...Array.from(pole.index.array, corner => corner + count)]);
  const { position, normal } = wornParts({ ...both, index });
  assert.deepEqual([...marksOf({ position, normal }).slice(0, 24)], new Array(24).fill(LEVEL_SIDE | UPRIGHT_SIDE));
});

test('a face at any slope is worn, and its corners still know the very normal they had', () => {
  const chance = mulberry32(7),
    slope = new THREE.Matrix4();
  let worn = 0;
  for (let i = 0; i < 400; i++) {
    slope.makeRotationFromEuler(new THREE.Euler(chance() * 6, chance() * 6, chance() * 6));
    const parts = partsOf(new THREE.BoxGeometry(1, 2, 3).toNonIndexed().applyMatrix4(slope)),
      { normal } = wornQuads(parts);
    for (let corner = 0; corner < 24; corner++) {
      const bytesOf = [...normal.subarray(corner * 3, corner * 3 + 3)],
        long = Math.hypot(...bytesOf) / 127;
      if (long > 0.97) continue;
      worn++;
      assert.ok(Math.abs((1 - long) / SHORT - 3) < 0.45);
      // as the shader reads it (`exactNormal`): the face's own first corner, from which each of its corners is found again
      const was = [...parts.normal.subarray(Math.floor(corner / 4) * 18, Math.floor(corner / 4) * 18 + 3)];
      if (!was[1]) continue; // no tiles lie on an upright face
      assert.deepEqual(
        bytesOf.map(value => Math.floor((value * 127) / Math.hypot(...bytesOf) + 0.5)),
        was,
      );
    }
  }
  const wall = partsOf(new THREE.BoxGeometry(1, 2, 3).toNonIndexed().applyMatrix4(slope.makeRotationY(0.83)));
  assert.deepEqual(
    marksOf(wornQuads(wall)),
    new Array(24).fill(LEVEL_SIDE | UPRIGHT_SIDE),
    'an upright wall is worn whichever way it looks',
  );
  assert.ok(worn > 400 * 24 * 0.9, `${worn} of ${400 * 24} corners are worn`);
});
