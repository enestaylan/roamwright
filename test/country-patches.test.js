// The country round a place and the city's edge on its horizon: patches that lie outside it, trees neither in it nor on a road, blocks that stand on the ground.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { countryPatches, countryTrees } from '../geometry/land/country-patches.js';
import { buildFarFlats } from '../geometry/towns/far-flats.js';

test('patches of a few kinds in turn, and trees on the planted ones, along the wide roads and alone', () => {
  const grounds = [{ surface: 'grass', colour: 1 }, { surface: 'soil', colour: 2 }], // prettier-ignore
    patches = countryPatches({ seed: 3, count: 30, near: 600, far: 1200, grounds });
  assert.deepEqual(patches.slice(0, 3).map(({ surface }) => surface), ['grass', 'soil', 'grass']); // prettier-ignore
  assert.deepEqual(patches, countryPatches({ seed: 3, count: 30, near: 600, far: 1200, grounds }), 'the same each time');
  const roads = [{ width: 8, line: [[-1500, 500], [1500, 500]] }, { width: 4, line: [[-1500, 700], [1500, 700]] }], // prettier-ignore
    inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 400,
    trees = countryTrees({ seed: 5, reach: 1500, inside, planted: patches.slice(0, 2), roads });
  assert.ok(trees.length > 200);
  for (const { x, z, size } of trees) {
    assert.ok(!inside(x, z) && Math.abs(z - 500) > 6 && Math.abs(z - 700) > 4, `${x}, ${z}`);
    assert.ok(size > 0.3 && size < 0.9);
  }
  const besides = z0 => trees.filter(({ z }) => Math.abs(z - z0) < 9).length;
  assert.ok(besides(508) > besides(704) + 50, 'the wide road is lined');
});

test('blocks of flats stand on the ground, as high as their storeys, and none where there is no ground', () => {
  const build = groundAt => {
      const faces = new CityFaces();
      buildFarFlats(faces, { quarters: [{ x: 0, z: 0, over: [50, 50], count: 8, storeys: [5, 5] }], groundAt, seed: 2 });
      return faces;
    },
    faces = build(() => 40),
    ups = Array.from({ length: faces.faces * 4 }, (_, i) => faces.position[i * 3 + 1]);
  assert.equal(Math.min(...ups), 34);
  assert.ok(Math.abs(Math.max(...ups) - 40 - 16.4) < 0.01);
  assert.equal(build(() => NaN).faces, 0);
});

test('a plot where many died has gaps and stands off its rows, and one that is told nothing is planted as before', () => {
  const points = [[0, 0], [200, 0], [200, 200], [0, 200]], // prettier-ignore
    plant = how => countryTrees({ seed: 5, reach: 900, inside: () => false, planted: [{ points, apart: 8, ...how }], alone: 0 }),
    even = plant({}),
    thin = plant({ stray: 0.9, gaps: 40 }),
    // the most trees and the fewest in any square of 40 m
    crowds = trees => {
      const all = Array.from({ length: 25 }, (_, i) => trees.filter(({ x, z }) => Math.floor(x / 40) === i % 5 && Math.floor(z / 40) === Math.floor(i / 5)).length); // prettier-ignore
      return [Math.min(...all), Math.max(...all)];
    },
    offRow = trees => trees.reduce((sum, { x }) => sum + (x % 8), 0) / trees.length;
  assert.deepEqual(even, plant({ stray: 0.2, kept: 0.8, gaps: 0 }));
  assert.ok(crowds(even)[0] > 12 && crowds(thin)[0] < 6 && crowds(thin)[1] > 14, `${crowds(even)} | ${crowds(thin)}`);
  assert.ok(offRow(thin) > 3 * offRow(even));
});
