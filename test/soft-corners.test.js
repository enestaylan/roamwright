/** The rounded edge where two walls stand out into a room. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { BEAD, layBead, layHoleBead, standsOut } from '../geometry/premises/soft-corners.js';

const cornersOf = faces =>
  Array.from({ length: faces.faces * 4 }, (_, i) => ({
    at: Array.from(faces.position.slice(i * 3, i * 3 + 3)),
    looks: Array.from(faces.normal.slice(i * 4, i * 4 + 3), share => share / 127),
  }));
const quadsOf = faces =>
  cornersOf(faces).reduce((quads, corner, i) => (i % 4 ? quads.at(-1).push(corner) : quads.push([corner]), quads), []);
const outOf = ([{ at: a }, { at: b }, { at: c }]) => {
  const [p, q] = [b, c].map(point => point.map((value, axis) => value - a[axis]));
  return [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
};

test('an edge is rounded where the walls stand out, and only there', () => {
  assert(standsOut([[0, 1], [1, 0]])); // prettier-ignore
  assert(!standsOut([[1, 0], [0, 1]])); // prettier-ignore
  assert(!standsOut([[0, 1], [0.05, 1]])); // prettier-ignore
});

test('a bead goes from one wall to the other, looks as each of them at its ends, and out of the wall between', () => {
  for (const turn of [0, 0.7, 2, 4]) {
    const look = angle => [Math.sin(angle + turn), Math.cos(angle + turn)],
      looks = [look(0), look(1.2)],
      faces = new CityFaces();
    faces.use(SURFACE.paint, [0.8, 0.8, 0.8], 0.2, 0);
    layBead(faces, { at: [3, -2], looks, up: [0, 2.6], out: 0.014, step: 1.3 });
    const quads = quadsOf(faces);
    assert.equal(quads.length, 6); // two halves of two heights, and what closes each above
    for (const quad of quads) {
      const out = outOf(quad);
      for (const { looks: own } of quad) assert(out.reduce((sum, value, axis) => sum + value * own[axis], 0) > 0, `turned ${turn}`);
    }
    for (const { at } of quads.flat()) assert(Math.hypot(at[0] - 3, at[2] + 2) < BEAD + 0.03);
  }
});

test('in a room the corner of a wall that comes in is round, and its floor and ceiling go up to it', () => {
  const building = readBuilding({
      name: 'Shop',
      front: { windows: null },
      outline: [[0, 0], [0, 8], [6, 8], [6, 4], [12, 4], [12, 0]], // prettier-ignore
      storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [2, 8], wide: 1 }] } }],
    }),
    { faces } = buildCell(building, building.cells[0]),
    slanting = cornersOf(faces).filter(({ looks: [x, y, z] }) => Math.abs(y) < 0.1 && Math.abs(x) > 0.2 && Math.abs(z) > 0.2),
    places = new Set(slanting.map(({ at: [x, , z] }) => `${x.toFixed(1)} ${z.toFixed(1)}`));
  assert.equal(places.size, 1, [...places].join('; ')); // the other five corners go in
});

test('the edge round an opening closes from the wall to its reveal, looking out and in to its middle', () => {
  const faces = new CityFaces(),
    hole = { u0: 1, u1: 3, v0: 0.9, v1: 2.4 },
    laid = [];
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
  layHoleBead(faces, hole, 0.3, { stuff: () => laid.push('wall'), sill: () => laid.push('sill') });
  assert.deepEqual(laid, ['sill', 'wall', 'wall', 'wall']);
  for (const quad of quadsOf(faces)) {
    const out = outOf(quad);
    for (const { at, looks } of quad) {
      assert(out.reduce((sum, value, axis) => sum + value * looks[axis], 0) > 0);
      assert(looks[2] > -0.01 && looks[0] * (2 - at[0]) + looks[1] * (1.65 - at[1]) > -0.01);
      assert(at[2] <= 0.3 + 1e-6 && at[2] >= 0.3 - BEAD - 1e-6);
    }
  }
});

test('level wall joints turn the corner and stop at the door without overlapping the boards', () => {
  const building = readBuilding({
    name: 'Shop',
    front: { windows: null },
    outline: [[0, 0], [0, 8], [6, 8], [6, 4], [12, 4], [12, 0]], // prettier-ignore
    storeys: [
      {
        height: 3.4,
        rooms: {
          name: 'hall',
          wall: { surface: 'wood', joints: { every: 0.6, high: 0.012, surface: 'steel' } },
          doors: [{ at: [2, 8], wide: 1 }],
        },
      },
    ],
  });
  const { faces } = buildCell(building, building.cells[0]);
  const quads = quadsOf(faces),
    lines = quads.filter((_, i) => faces.kind[i * 16] === SURFACE.steel);
  assert.ok(lines.some(quad => quad.some(({ looks: [x, , z] }) => Math.abs(x) > 0.2 && Math.abs(z) > 0.2)));
  const courses = new Set();
  for (const quad of lines) {
    const ys = quad.map(({ at }) => at[1]);
    courses.add(+Math.max(...ys).toFixed(2));
    assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 0.012) < 1e-5);
    if (Math.max(...ys) < 2 && quad.every(({ at }) => at[2] > 7.5))
      assert.ok(quad.every(({ at }) => at[0] < 1.51) || quad.every(({ at }) => at[0] > 2.49));
  }
  assert.deepEqual([...courses].sort(), [0.6, 1.2, 1.8, 2.4, 3]);
  // Only coplanar boards can overlap these strips. A door reveal runs unbroken down to the floor.
  const north = lines.find(quad => quad.every(({ looks }) => looks[2] === 1))[0].at[2];
  const boards = quads.filter(
    (quad, i) => faces.kind[i * 16] === SURFACE.wood && quad.every(({ at, looks }) => at[2] === north && looks[2] === 1),
  );
  assert.ok(boards.length);
  for (const quad of boards) {
    const ys = quad.map(({ at }) => at[1]);
    for (const y of courses) assert.ok(Math.max(...ys) < y - 0.011 || Math.min(...ys) > y - 0.001);
  }
});
