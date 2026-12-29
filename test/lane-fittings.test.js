/** What stands at the edge of a quiet street: it is as large as told, and open to the front. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { lookingAt } from '../geometry/towns/lane-fittings.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

function boundsOf(item) {
  const faces = new CityFaces();
  buildFitting(faces, { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3, ...item });
  const { position } = faces.parts();
  return [0, 1, 2].map(k => {
    const axis = Array.from({ length: position.length / 3 }, (_, i) => position[i * 3 + k]);
    return [Math.min(...axis), Math.max(...axis)];
  });
}

test('a niche for bins stands on its ground, no wider or higher than told', () => {
  const [[x0, x1], [y0, y1], [z0, z1]] = boundsOf({ kind: 'binNiche', wide: 3, deep: 1.2, high: 1.5, bins: 3 });
  assert.ok(Math.abs(x1 - x0 - 3) < 0.01 && Math.abs(z1 - z0 - 1.2) < 0.01);
  assert.ok(y0 < -0.3 && Math.abs(y1 - 1.5) < 1e-6);
  assert.ok(boundsOf({ kind: 'binNiche', roofed: true })[1][1] > 1.4);
});

test('a roof for cars is as wide as its cars and leaves room to stand under', () => {
  const [[x0, x1], [, y1]] = boundsOf({ kind: 'carPort', cars: 4, bay: 2.5 });
  assert.ok(Math.abs(x1 - x0 - 10.4) < 0.01 && y1 > 2.3 && y1 < 2.7);
});

test('what is told to look at a place does', () => {
  const { ax, az, to } = lookingAt({ kind: 'kiosk', x: 2, z: 3, to: [2, 9] });
  assert.ok(Math.abs(ax - 1) < 1e-9 && Math.abs(az) < 1e-9 && to === undefined); // south of it: its front is `[-az, ax]`
  assert.ok(Math.abs(lookingAt({ kind: 'bench', x: 2, z: 3, to: [2, 9] }).ax + 1) < 1e-9); // its back is where others have their front
  const [, [y0, y1], [, z1]] = boundsOf({ kind: 'kiosk', high: 2 });
  assert.ok(y0 < 0 && y1 < 2.2 && z1 > 0.85);
});
