/** A roof with two gables: as high as its slope says, over its walls, and every face of it looks outward. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { gabledRoof } from '../geometry/premises/gabled-roof.js';

const LONG = [[0, 0], [30, 0], [30, -12], [0, -12]], // prettier-ignore
  built = (outline, roof) => {
    const faces = new CityFaces(),
      { ridge } = gabledRoof(faces, outline, { top: 5, roof }),
      { position, normal } = faces.parts(),
      corners = Array.from({ length: position.length / 3 }, (_, i) => ({
        at: [...position.subarray(i * 3, i * 3 + 3)],
        looks: [...normal.subarray(i * 4, i * 4 + 3)].map(value => value / 127),
      }));
    return { ridge, corners, count: faces.faces };
  };

test('its ridge runs the longer way, whichever corner comes first', () => {
  for (const outline of [LONG, [...LONG.slice(1), LONG[0]]]) {
    const { ridge, corners } = built(outline, { slope: 0.5, eave: 1, verge: 0.5 });
    assert.equal(ridge, 8);
    const tops = corners.filter(({ at: [, y] }) => y > 7.99);
    assert.ok(tops.length && tops.every(({ at: [, , z] }) => Math.abs(z + 6) < 0.01));
    const ends = corners.map(({ at: [x] }) => x);
    assert.ok(Math.abs(Math.min(...ends) + 0.5) < 1e-4 && Math.abs(Math.max(...ends) - 30.5) < 1e-4);
    assert.ok(Math.abs(Math.min(...corners.map(({ at: [, y] }) => y)) - 4.34) < 0.01); // its edge under the eaves
  }
});

test('its slopes look up, its gables out', () => {
  const { corners } = built(LONG, { slope: 0.5, eave: 1, verge: 0.5 });
  for (const {
    at: [x, y, z],
    looks,
  } of corners.filter(({ looks: [, up] }) => Math.abs(up) < 0.05)) // prettier-ignore
    if (Math.abs(looks[0]) > 0.9) assert.ok(Math.sign(looks[0]) === Math.sign(x - 15), `${x} ${y} ${z}`);
    else assert.ok(Math.sign(looks[2]) === Math.sign(z + 6), `${x} ${y} ${z}`);
  assert.ok(
    corners.some(({ looks }) => looks[1] > 0.8 && looks[2] > 0.3) && corners.some(({ looks }) => looks[1] > 0.8 && looks[2] < -0.3),
  );
});

test('sheet has its seams', () => {
  assert.ok(built(LONG, { surface: 'metal', seams: 0.5 }).count > built(LONG, { surface: 'metal' }).count + 100);
});
