// The country round a place and the city's edge on its horizon: patches that lie outside it, trees neither in it nor on a road, blocks that stand on the ground.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { countryBelt, countryPatches, countryTrees } from '../geometry/land/country-patches.js';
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

test('a planted plot runs along its slope on lines of one height, never square to the map, in plantings of one age, thinner at its edge and where many died', () => {
  const points = [[0, 0], [300, 0], [300, 300], [0, 300]], // prettier-ignore
    heightAt = (x, z) => 0.12 * x + 0.16 * z, // a slope rising to the south-east
    plant = (how, given = {}) =>
      countryTrees({ seed: 5, reach: 900, inside: () => false, planted: [{ points, apart: 8, ...how }], alone: 0, ...given }),
    onSlope = plant({ stray: 0, clumps: 0, edge: 0 }, { heightAt }),
    step = 8 * 0.2, // its fall from one row to the next
    offLine = ({ x, z }) => {
      const height = heightAt(x, z) / step;
      return Math.abs(height - Math.round(height));
    };
  assert.ok(onSlope.filter(tree => offLine(tree) < 0.12).length > 0.9 * onSlope.length, 'on the lines of one height');
  const flat = plant({ stray: 0, clumps: 0, edge: 0 }),
    squared = flat.filter(({ x, z }) => Math.abs(x / 8 - Math.round(x / 8)) < 0.05 && Math.abs(z / 8 - Math.round(z / 8)) < 0.05);
  assert.ok(squared.length < 0.05 * flat.length, `${squared.length} of ${flat.length} on the map's squares`);
  // within a square of 20 m the sizes are alike; across the plot they are not
  const sized = plant({ sizes: [0.2, 1], ageSpan: 110 }),
    spread = list => {
      const mean = list.reduce((sum, { size }) => sum + size, 0) / list.length;
      return list.reduce((sum, { size }) => sum + (size - mean) ** 2, 0) / list.length;
    },
    squares = Map.groupBy(sized, ({ x, z }) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`),
    within = [...squares.values()].filter(list => list.length > 3);
  assert.ok(within.reduce((sum, list) => sum + spread(list), 0) / within.length < 0.5 * spread(sized), 'plantings of one age');
  const edged = plant({ stray: 0.2, edge: 24 }),
    density = (from, to) => edged.filter(({ x, z }) => Math.min(x, z, 300 - x, 300 - z) >= from && Math.min(x, z, 300 - x, 300 - z) < to).length / ((300 - 2 * from) ** 2 - (300 - 2 * to) ** 2); // prettier-ignore
  assert.ok(density(0, 8) < 0.6 * density(60, 150), 'thinner at its edge');
  const dense = plant({}),
    thin = plant({ stray: 0.9, gaps: 40, kept: 0.5 });
  assert.ok(thin.length < 0.6 * dense.length);
  assert.deepEqual(dense, plant({ stray: 0.2, kept: 0.8, gaps: 0 }), 'the same each time');
});

test('a margin round worked land reaches out in tongues and bays, closes on itself, and lies even when told', () => {
  const land = { x0: -500, x1: 500, z0: -800, z1: 800 },
    out = edge => edge.map(([x, z]) => Math.max(land.x0 - x, x - land.x1, land.z0 - z, z - land.z1)),
    ragged = out(countryBelt(land, 60)),
    even = out(countryBelt(land, 60, { ragged: 0 }));
  assert.ok(Math.max(...ragged) / Math.min(...ragged) > 2, 'tongues twice as long as the bays are deep');
  assert.ok(Math.min(...ragged) > 0, 'never on the land itself');
  assert.ok(Math.abs(ragged[0] - ragged.at(-1)) < 12, 'no step where it closes');
  assert.ok(even.every(away => Math.abs(away - 60) < 1e-9));
  assert.notDeepEqual(countryBelt(land, 60, { seed: 1 }), countryBelt(land, 60));
});

test('where a hillside levels out, its contours cannot pull whole rows together or leave a strip bare', () => {
  const points = [[0, 0], [300, 0], [300, 300], [0, 300]], // prettier-ignore
    heightAt = (x, z) => 0.5 * Math.min(z, 150) + 0.025 * z,
    make = () =>
      countryTrees({
        seed: 17,
        reach: 500,
        inside: () => false,
        alone: 0,
        heightAt,
        planted: [{ points, apart: 10, stray: 0, edge: 0, clumps: 0, kept: 1 }],
        roads: [
          {
            line: [
              [150, 0],
              [150, 300],
            ],
            width: 4,
          },
        ],
      }),
    trees = make();
  assert.deepEqual(trees, make());
  assert.ok(trees.every(({ x }) => Math.abs(x - 150) >= 4));
  for (let z = 170; z <= 280; z += 10) {
    const row = trees.filter(tree => Math.abs(tree.z - z) <= 5);
    assert.ok(row.length >= 27, `only ${row.length} trees within half a spacing of ${z}`);
  }
});

test('surveyed rows stay straight on a slope and overlapping plots leave room for each stem', () => {
  const points = [[0, 0], [100, 0], [100, 100], [0, 100]], // prettier-ignore
    plot = { points, rows: 0, apart: 5, stray: 0, kept: 1, edge: 0, clumps: 0 },
    trees = countryTrees({
      seed: 5,
      reach: 200,
      inside: () => false,
      planted: [plot, plot],
      heightAt: (x, z) => x * 0.17 + z * 0.06,
      alone: 0,
    });
  assert.equal(trees.length, 19 * 19);
  assert.equal(new Set(trees.map(({ x, z }) => x + ',' + z)).size, trees.length);
  assert.ok(trees.every(({ x, z }) => x % 5 === 0 && z % 5 === 0));
});

test('a new plot leaves the avenue and lone trees in place, even when each is drawn separately', () => {
  const base = { seed: 3, reach: 100, inside: () => false, alone: 20 },
    roads = [
      {
        line: [
          [-95, 80],
          [95, 80],
        ],
        width: 9,
      },
    ],
    planted = [
      {
        points: [
          [-90, -90],
          [90, -90],
          [90, -10],
          [-90, -10],
        ],
      },
    ],
    singles = countryTrees({ ...base, roads, lined: Infinity }),
    lined = countryTrees({ ...base, roads, alone: 0 }),
    together = countryTrees({ ...base, roads, planted });
  assert.ok(lined.length > 0 && together.length > lined.length + singles.length);
  assert.deepEqual(together.slice(-singles.length), singles);
  assert.deepEqual(together.slice(-singles.length - lined.length, -singles.length), lined);
});
