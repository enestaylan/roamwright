import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SIDE } from '../geometry/builder/city-surface.js';
import { LEVEL_SIDE, UPRIGHT_SIDE, wornSides } from '../geometry/meshes/worn-sides.js';

const marksOf = faces => wornSides(faces.position, faces.faces);
const BOTH = LEVEL_SIDE | UPRIGHT_SIDE;

test('a block is worn along all its edges, and only where two of its faces meet', () => {
  const whole = new CityFaces();
  whole.slab([0, 2], [0, 0.4], [0, 0.5], SIDE.all);
  assert.deepEqual([...marksOf(whole)], new Array(24).fill(BOTH));
  const onWall = new CityFaces();
  onWall.slab([0, 2], [0, 0.4], [0, 0.5], SIDE.front | SIDE.top);
  // the front is worn at its head, the top along its front; what ends in the wall or the ground is not
  assert.deepEqual([...marksOf(onWall)], [0, 0, LEVEL_SIDE, LEVEL_SIDE, LEVEL_SIDE, LEVEL_SIDE, 0, 0]);
});

test('a wall cut into panels is worn at its corner, not where it was cut', () => {
  const faces = new CityFaces();
  for (const [low, high] of [[0, 1], [1, 2.2], [2.2, 3]]) faces.panel(0, low, 4, high); // prettier-ignore
  faces.place({ x: 4, y: 0, z: 0, ax: 0, az: -1, nx: 1, nz: 0 }).panel(0, 0, 5, 3); // the next wall, round the corner in one piece
  const marks = marksOf(faces);
  for (let face = 0; face < 3; face++) assert.deepEqual([...marks.slice(face * 4, face * 4 + 4)], [0, UPRIGHT_SIDE, 0, UPRIGHT_SIDE]);
  assert.deepEqual([...marks.slice(12)], [UPRIGHT_SIDE, 0, UPRIGHT_SIDE, 0]);
});

test('an inner corner is not worn, nor a face that was not asked for', () => {
  const faces = new CityFaces();
  faces.panel(0, 0, 4, 3);
  faces.place({ x: 0, y: 0, z: 0, ax: 0, az: 1, nx: 1, nz: 0 }).panel(0, 0, 5, 3);
  assert.deepEqual([...marksOf(faces)], new Array(8).fill(0));
  const block = new CityFaces();
  block.slab([0, 2], [0, 0.4], [0, 0.5], SIDE.all);
  assert.deepEqual([...wornSides(block.position, 6, { takes: () => false })], new Array(24).fill(0));
});

test('it finds the same far from the origin', () => {
  const faces = new CityFaces();
  faces.place({ x: 512.3, y: 40, z: -871.2, ax: Math.cos(0.7), az: Math.sin(0.7), nx: -Math.sin(0.7), nz: Math.cos(0.7) });
  faces.slab([0, 2], [0, 0.4], [0, 0.5], SIDE.all);
  assert.deepEqual([...marksOf(faces)], new Array(24).fill(BOTH));
});

test('two boards a finger apart are each worn along the joint', () => {
  const boards = new CityFaces();
  for (const left of [0, 0.212]) boards.slab([left, left + 0.2], [0, 2], [0, 0.1], SIDE.all);
  assert.deepEqual([...marksOf(boards)], new Array(48).fill(BOTH));
});
