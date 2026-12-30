/** `trimWall`: skirting, the line over a painted band and casings, round the doors of a wall. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, OPEN_SKY, SURFACE } from '../geometry/builder/city-surface.js';
import { trimWall } from '../geometry/premises/wall-trim.js';

const door = { u0: 2, u1: 3, v0: 0, v1: 2.1, kind: 'door' },
  pane = { u0: 4, u1: 5, v0: 0.9, v1: 2.2, kind: 'window' };

// The boxes of every four corners that are built, in the wall's own frame.
function built(words) {
  const faces = new CityFaces();
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
  trimWall(faces, { across: [0, 6], foot: 0, holes: [door, pane], ...words });
  const { position } = faces,
    corners = Array.from({ length: faces.faces * 4 }, (_, i) => [...position.slice(i * 3, i * 3 + 3)]);
  return Array.from({ length: faces.faces }, (_, i) => corners.slice(i * 4, i * 4 + 4));
}
const middles = quads => quads.map(quad => [0, 1, 2].map(axis => quad.reduce((sum, corner) => sum + corner[axis], 0) / 4));

test('a skirting runs along the foot and leaves the doorway free', () => {
  const quads = built({ skirting: { high: 0.12 } });
  assert.ok(quads.length > 0);
  assert.ok(quads.flat().every(([x, y]) => y < 0.1201 && !(x > 1.941 && x < 3.059)));
});

test('a skirting that says nothing is of the wall itself, and one that names a stuff is of that', () => {
  const told = skirting => {
    const faces = new CityFaces(),
      used = [];
    faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
    faces.use = (...stuff) => used.push(stuff);
    trimWall(faces, { across: [0, 6], foot: 0, wall: { surface: 'wood', colour: 0xffffff, wear: 0.3 }, skirting });
    return used[0];
  };
  assert.deepEqual(told(true)[0], SURFACE.wood);
  assert.deepEqual([told({ surface: 'granite' })[0], told({ surface: 'granite' })[2]], [SURFACE.granite, 0.3]);
});

test('a line over a painted band stops at a window that it meets', () => {
  const quads = built({ line: { at: 1.2 } });
  assert.ok(quads.flat().every(([x, y]) => y > 1.19 && y < 1.25 && !(x > 4.001 && x < 4.999) && !(x > 2.001 && x < 2.999)));
});

test('a casing goes round a doorway and round no window, and the skirting ends at it', () => {
  const quads = built({ casing: { wide: 0.1 }, skirting: {} });
  assert.ok(
    middles(quads).some(([x, y]) => x > 2.4 && x < 2.6 && y > 2.1),
    'over the door',
  );
  assert.ok(!middles(quads).some(([x, y]) => x > 3.5 && y > 0.5), 'none round the window');
  const foot = quads.filter(quad => quad.every(([, y]) => y < 0.1001)).flat();
  assert.ok(foot.length > 0 && foot.every(([x]) => x < 1.9001 || x > 3.0999));
  assert.equal(built({}).length, 0);
});

test('battens run one over another at their own heights, and stop at the doorway', () => {
  const quads = built({ lines: { from: 0.8, every: 0.5, many: 4, high: 0.04 } }),
    heights = new Set(quads.flat().map(([, y]) => Math.round(y * 100)));
  assert.deepEqual(
    [...heights].sort((a, b) => a - b),
    [80, 84, 130, 134, 180, 184, 230, 234],
  );
  assert.ok(quads.flat().every(([x, y]) => y > 2.1 || !(x > 1.941 && x < 3.059)));
});

test('a casing continuing through a floor leaves its surface to the floor alone', () => {
  const sides = built({ casing: {}, holes: [{ ...door, goesUp: true, v1: 3.7 }] });
  for (const x of [door.u0, door.u1]) assert.ok(sides.some(quad => quad.some(([u, y]) => u === x && Math.abs(y - 3.7) < 1e-6)));
  assert.ok(sides.every(quad => !quad.every(([, y]) => Math.abs(y - 3.7) < 1e-6)));
});
