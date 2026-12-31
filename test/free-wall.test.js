/** A wall that stands free: whole round its corners, open where it says, and in one's way everywhere else. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layFreeWall } from '../geometry/premises/free-wall.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const at = (solids, x, z, y) => solids.some(({ points, y0, y1 }) => y > y0 && y < y1 && insidePolygon(points, x, z)),
  volume = solids => solids.reduce((sum, { points, y0, y1 }) => sum + Math.abs(polygonArea(points)) * (y1 - y0), 0),
  SQUARE = [[0, 0], [8, 0], [8, 8], [0, 8]]; // prettier-ignore

test('it goes round its corners without a gap or a double, whichever way it is told', () => {
  for (const line of [SQUARE, SQUARE.toReversed()]) {
    const { solids } = layFreeWall({ line, closed: true, high: 1, sunk: 0, thick: 0.4 });
    assert.ok(Math.abs(volume(solids) - (8.4 ** 2 - 7.6 ** 2)) < 1e-6);
    for (const [x, z] of SQUARE) assert.ok(at(solids, x + (x ? 0.15 : -0.15), z + (z ? 0.11 : -0.11), 0.5)); // beside the seam, not on it
  }
});

test('one passes its gate and sees through its windows, and a slot stops one', () => {
  const gate = { at: [1, 0.4], wide: 3, to: 3.2, frame: { broad: 0.5, deep: 2 } },
    { solids, build } = layFreeWall({ line: [[-10, 0], [12, 0]], high: 4, openings: [gate, { every: 2, wide: 0.3, from: 1, to: 3 }, { at: [9, 0], wide: 1, from: 1, to: 2 }] }); // prettier-ignore
  assert.ok(!at(solids, 1, 0, 1.7), 'the gate');
  assert.ok(at(solids, 1, 0, 3.4), 'its head');
  assert.ok(at(solids, 2.7, 0.9, 1.7) && !at(solids, 2.4, 0.9, 1.7), 'its frame, as deep as it says');
  assert.ok(!at(solids, 9, 0, 1.5) && at(solids, 9, 0, 0.5), 'a window over its sill');
  for (let x = -9.95; x < 12; x += 0.1) if (Math.abs(x - 1) > 1.6 && Math.abs(x - 9) > 0.6) assert.ok(at(solids, x, 0, 1.7), `at ${x}`);
  const faces = new CityFaces();
  build(faces);
  assert.ok(faces.parts().faces > 60);
});

test('the stones of its coping run with it, whichever way it goes', () => {
  const faces = new CityFaces(),
    [x, z] = [6, 8];
  layFreeWall({ line: [[2, 1], [2 + x, 1 + z]], high: 1, thick: 0.4, cap: { high: 0.1, out: 0.05 } }).build(faces); // prettier-ignore
  const { position, along } = faces.parts(),
    top = [];
  for (let i = 0; i < position.length / 3; i++) if (Math.abs(position[i * 3 + 1] - 1.1) < 1e-6) top.push([along[i * 2], along[i * 2 + 1]]);
  const on = (axis, pick) => pick(...top.map(corner => corner[axis]));
  assert.ok(Math.abs(on(0, Math.max) - on(0, Math.min) - 10) < 1e-3, 'as long as the wall');
  assert.ok(top.some(([u, v]) => Math.hypot(u, v) < 1e-3) && top.some(([u, v]) => Math.hypot(u - 10, v - 0.5) < 1e-3), 'and square to it');
});

test('what does not fit is refused, and a gate open to the sky breaks the coping', () => {
  const line = [[0, 0], [6, 0]], // prettier-ignore
    count = openings => {
      const faces = new CityFaces();
      layFreeWall({ line, openings }).build(faces);
      return faces.parts().faces;
    };
  assert.ok(count([{ at: [3, 0], wide: 2 }]) > count([]));
  assert.throws(() => count([{ at: [5.8, 0], wide: 2 }]), /no room/);
  assert.throws(() => count([{ at: [3, 0], wide: 2, head: 1 }]), /no "head"/);
  assert.throws(() => count([{ wide: 2 }]), /`at` or by `every`/);
  assert.throws(() => layFreeWall({ line: [[0, 0]] }), /two points/);
});

test('a splayed gate widens at both jambs and rises under the lintel towards the right face', () => {
  const wall = { line: [[-4,0],[4,0]], high: 4, thick: 1, cap: null }, // prettier-ignore
    gate = { at: [0, 0], wide: 2, to: 2.5, splay: 0.75 },
    { solids, build } = layFreeWall({ ...wall, openings: [gate] });
  for (const x of [-1.4, 1.4]) {
    assert.ok(at(solids, x, -0.4, 1));
    assert.ok(!at(solids, x, 0.4, 1));
  }
  const faces = new CityFaces();
  build(faces);
  const { position } = faces.parts();
  const has = (x, y, z) => position.some((v, i) => i % 3 === 0 && v === x && position[i + 1] === y && position[i + 2] === z);
  assert.ok(has(-1, 2.5, -0.5) && has(1, 2.5, -0.5) && has(-1.75, 3.25, 0.5) && has(1.75, 3.25, 0.5));
  assert.throws(() => layFreeWall({ ...wall, openings: [{ ...gate, to: 3.6 }] }), /room over/);
  assert.throws(() => layFreeWall({ ...wall, openings: [gate, { at: [2, 0], wide: 1 }] }), /no room/);
});
