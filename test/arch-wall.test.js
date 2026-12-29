/** The wall over an arch of two centres. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { archWall, onArch } from '../geometry/towns/arch-wall.js';

test('an arch springs upright, meets in its crown, and is round where it rises half its width', () => {
  for (const [clear, rise] of [
    [2.4, 1.2],
    [2.4, 1.8],
    [6, 5],
  ]) {
    const near = (point, x, y) => assert.ok(Math.hypot(point[0] - x, point[1] - y) < 1e-6, `${point} is not ${x}, ${y}`);
    near(onArch(clear, rise, 0), -clear / 2, 0);
    near(onArch(clear, rise, 1), clear / 2, 0);
    near(onArch(clear, rise, 0.5), 0, rise);
    assert.ok(Math.abs(onArch(clear, rise, 0.001)[0] + clear / 2) < 1e-3, 'it leaves its foot upright');
    assert.ok(Math.abs(onArch(clear, rise, 0.4999, 0.3)[0]) < 0.01, 'and so does the ring about it meet');
  }
  for (const share of [0.1, 0.3, 0.8]) assert.ok(Math.abs(Math.hypot(...onArch(2, 1, share)) - 1) < 1e-9);
});

test('its wall leaves the opening free, faces outwards, and stays within its ends', () => {
  const points = [],
    own = { clear: 2.4, rise: 1.8, spring: 2, half: 1.5, top: 4.2, thick: 0.5 };
  archWall({ raw: (x, y, z, nx, ny, nz) => points.push({ at: [x, y, z], normal: [nx, ny, nz] }) }, own, [0.5, 0.5, 0.5]);
  assert.ok(points.length % 3 === 0 && points.length < 1700);
  for (let i = 0; i < points.length; i += 3) {
    const [a, b, c] = points.slice(i, i + 3).map(({ at }) => at),
      [u, v] = [b, c].map(end => end.map((value, k) => value - a[k])),
      cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      facing = cross.reduce((sum, value, k) => sum + value * points[i].normal[k], 0);
    assert.ok(facing > -1e-9, `the triangle ${i / 3} looks the other way`);
    const [x, y] = [0, 1].map(k => (a[k] + b[k] + c[k]) / 3);
    if (Math.abs(x) < 1) assert.ok(y > own.spring + 0.5, `there is wall in the opening at ${x}, ${y}`);
    assert.ok(Math.abs(x) <= own.half + 1e-9 && y <= own.top + 1e-9);
  }
});
