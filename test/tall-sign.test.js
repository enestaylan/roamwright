// Tall signs reach over the heads, are read from both sides, and hang where nothing else does.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { houseLook } from '../geometry/towns/city-building.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { buildTallSign, tallSigns } from '../geometry/towns/tall-sign.js';

const FRAME = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };
const built = given => {
  const faces = new CityFaces();
  faces.place(FRAME, { gap: 16, rise: 12 });
  buildTallSign(faces, given);
  return faces;
};
const along = (faces, axis) => Array.from({ length: faces.faces * 4 }, (_, i) => faces.position[i * 3 + axis]);

test('a sign of any size stands between its foot and its crown, out from the wall and alike on both sides', () => {
  for (const given of [
    {},
    { name: 'HOTEL 9', high: 9, wide: 1.4, crown: 'arrow' },
    { name: 'BAR', high: 2, wide: 0.6, foot: 3, crown: 'none', bulbs: 0 },
  ]) {
    const faces = built(given),
      { high = 5, wide = 1, foot = 5.4 } = given,
      [xs, ys, zs] = [0, 1, 2].map(axis => along(faces, axis));
    assert.ok(Math.min(...ys) >= foot - 1e-6 && Math.max(...ys) < foot + high + wide * 1.3, JSON.stringify(given));
    assert.ok(Math.min(...xs) > -0.05 && Math.max(...xs) < 0.35 + wide * 1.2);
    assert.ok(Math.abs(Math.min(...zs) + Math.max(...zs)) < 1e-6);
  }
});

test('they hang along fronts with shops, never before a screen, and each is a thing of the street', () => {
  const house = { footprint: [[0, 0], [60, 0], [60, 20], [0, 20]], sides: ['street', 'court', 'court', 'court'], seed: 3, height: 30, built: 1920, use: 'shop', storeys: 7 }, // prettier-ignore
    houses = [{ ...house, look: { ...houseLook(house), dress: { ...houseLook(house).dress, ground: 'shop' } } }],
    all = tallSigns(houses, { names: ['JAZZ', 'TEA 24'], every: 6, seed: 2 }),
    kept = tallSigns(houses, { names: ['JAZZ', 'TEA 24'], every: 6, seed: 2, beside: [{ line: [[0, 0], [30, 0]], up: [6, 20] }] }); // prettier-ignore
  assert.ok(all.some(({ x }) => x < 33) && all.length > 2);
  assert.ok(kept.length > 0 && kept.every(({ x }) => x > 32.9));
  for (const row of all) {
    const faces = new CityFaces();
    buildFitting(faces, { y: 0, ...row });
    assert.ok(faces.faces > 40);
  }
});
