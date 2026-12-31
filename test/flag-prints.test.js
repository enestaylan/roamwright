import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { repainted } from '../geometry/builder/roofed-faces.js';
import { raysBadge, sealPrint } from '../geometry/towns/flag-prints.js';
import { layPrint } from '../geometry/towns/printed-face.js';

const SHEET = { wide: 3, high: 4 },
  laid = print => {
    const faces = new CityFaces();
    faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
    layPrint(faces, print, { ...SHEET, cloth: true });
    return faces;
  };

test('a name round a seal lies wholly in its ring, over the top and under it, and is read from left to right in both', () => {
  const seal = { ...SHEET, upper: 0x7a1f2b, lower: 0x23406e, seal: 0xf2f0ea, size: 0.6, at: 0.5 },
    bare = laid(sealPrint({ ...seal, around: ['', ''] })).faces,
    faces = laid(sealPrint({ ...seal, around: ['LONG SCHOOL', 'BY THE RIVER'] }));
  assert.ok(faces.faces > bare + 40, 'its letters');
  const middle = face => [0, 1, 2].map(k => [0, 1, 2, 3].reduce((sum, corner) => sum + faces.position[(face * 4 + corner) * 3 + k], 0) / 4);
  let [first, last] = [null, null];
  for (let face = bare; face < faces.faces; face++) {
    const [x, y] = middle(face),
      off = Math.hypot(x, y - 2);
    assert.ok(off > 0.9 * 0.66 && off < 0.9 * 0.95, `a stroke ${off.toFixed(2)} m from the middle`);
    if (y > 2) ((first ??= x), (last = x));
  }
  assert.ok(first < last);
});

test('only the side told of is painted anew, and only what is of that stuff', () => {
  const faces = new CityFaces(),
    lay = (surface, x) => {
      faces.use(surface, [0.8, 0.7, 0.6]);
      faces.ground([[x, 0, 0], [x + 1, 0, 0], [x, 0, 1], [x + 1, 0, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]); // prettier-ignore
    };
  repainted(
    faces,
    { surface: SURFACE.travertine, tint: [0.5, 0.5, 0.5] },
    () => {
      lay(SURFACE.travertine, 0);
      lay(SURFACE.travertine, 5);
      lay(SURFACE.wood, 0);
    },
    ([x]) => x < 3,
  );
  const [near, far, wood] = [0, 1, 2].map(face => faces.paint[face * 16]);
  assert.ok(Math.abs(near * 2 - far) <= 1 && wood === far);
});

test('a badge of rays has as many as asked for, the same on both sides, all within its seal', () => {
  const badge = raysBadge({ rays: 1, band: 2, waves: 3, many: 5, swell: 1 });
  assert.deepEqual(badge.map(({ colour }) => colour), [1, 1, 1, 1, 1, 2, 3]); // prettier-ignore
  const points = badge.flatMap(shape => shape.points);
  assert.ok(points.every(([x, y]) => Math.hypot(x, y) < 0.64));
  assert.ok(Math.abs(points.reduce((sum, [x]) => sum + x, 0)) < 1e-9);
});
