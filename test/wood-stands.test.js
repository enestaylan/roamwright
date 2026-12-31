/** Woods by their outlines: kinds in their shares and in groups, distances, rows, glades, undergrowth between the stems, and rows of data that are wrong. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { standWoods } from '../geometry/plants/wood-stands.js';
import { standWoodsAmong } from '../geometry/towns/wood-among-houses.js';
import { insidePolygon } from '../math/plane/polygon.js';

const hill = [[0, 0], [200, 0], [200, 150], [0, 150]], // prettier-ignore
  pines = { points: hill, kinds: { pine: 3, ash: 1 }, apart: 5, size: [0.8, 1.2] };

const nearestOf = plants =>
  plants.map((a, i) => Math.min(...plants.map((b, k) => (i === k ? Infinity : Math.hypot(a.x - b.x, a.z - b.z)))));

test('a wood fills its outline with its kinds, in their shares and in groups', () => {
  const plants = standWoods([pines]),
    full = (200 * 150) / (25 * 0.866);
  assert.ok(plants.length > full * 0.85 && plants.length < full * 1.1, `${plants.length} of ${full}`);
  assert.ok(plants.every(({ x, z, size }) => insidePolygon(hill, x, z) && size >= 0.8 && size <= 1.2));
  const pine = plants.filter(({ kind }) => kind === 'pine').length / plants.length;
  assert.ok(Math.abs(pine - 0.75) < 0.1, `${pine}`);
  assert.ok(Math.min(...nearestOf(plants)) >= 5 * 0.55 - 1e-9);
  // the ash next to an ash
  const likes = list => {
    const ash = list.filter(({ kind }) => kind === 'ash'),
      by = ash.filter(a => list.some(b => a !== b && b.kind === 'ash' && Math.hypot(a.x - b.x, a.z - b.z) < 7));
    return by.length / ash.length;
  };
  assert.ok(likes(plants) > likes(standWoods([{ ...pines, groups: 0 }])), 'kinds keep together');
  assert.deepEqual(standWoods([pines]), plants);
  assert.notDeepEqual(standWoods([pines], { seed: 2 }), plants);
});

test('what was planted stands in rows, the way they run', () => {
  const way = 0.3,
    plants = standWoods([{ ...pines, rows: way, loose: 0 }]),
    off = plants.map(({ x, z }) => (z * Math.cos(way) - x * Math.sin(way)) / 5);
  assert.ok(off.every(row => Math.abs(row - Math.round(row)) < 1e-6));
});

test('nothing stands where it is closed or in a glade, and undergrowth keeps off the stems', () => {
  const glade = [[50, 50], [90, 50], [90, 90], [50, 90]], // prettier-ignore
    asked = new Set(),
    isOpen = (x, z, clear) => (asked.add(clear), x > 20 + clear),
    plants = standWoods([{ ...pines, holes: [glade], clear: 3 }, { points: hill, kinds: { bush: 1 }, apart: 2, size: [1, 1], kept: 0.5 }], { isOpen }), // prettier-ignore
    [trees, low] = [0, 1].map(stand => plants.filter(plant => plant.stand === stand));
  assert.deepEqual([...asked], [3, 1]);
  assert.ok(trees.every(({ x, z }) => x > 23 && !insidePolygon(glade, x, z)));
  assert.ok(low.length > trees.length);
  assert.ok(low.every(({ x, z }) => trees.every(tree => Math.hypot(tree.x - x, tree.z - z) >= 2 * 0.55 - 1e-9)));
});

test('among houses and ways trees keep farther off than shrubs, and none stands on what bears no plant', () => {
  const house = [[60, 60], [90, 60], [90, 80], [60, 80]], // prettier-ignore
    { trees, shrubs } = standWoodsAmong({
      trees: [pines],
      shrubs: [{ points: hill, kinds: { bush: 1 }, apart: 2.5, size: [1, 1] }],
      roads: [{ width: 6, line: [[-50, 30], [250, 30]] }], // prettier-ignore
      houses: [house],
      isSoft: x => x < 150,
    }),
    byRoad = plants => Math.min(...plants.map(({ z }) => Math.abs(z - 30)));
  assert.ok(byRoad(trees) >= 4.1 && byRoad(shrubs) >= 3.5 && byRoad(shrubs) < 4);
  assert.ok([...trees, ...shrubs].every(({ x, z }) => x < 150 && !insidePolygon(house, x, z)));
});

test('low boughs do not hang into a roadway: the tree stands back, over a path it may stay', () => {
  const rows = { trees: [pines], roads: [{ width: 6, line: [[-50, 30], [250, 30]] }, { width: 2, line: [[-50, 90], [250, 90]] }] }, // prettier-ignore
    { trees } = standWoodsAmong({ ...rows, boughs: { pine: 5 } }),
    usual = standWoodsAmong(rows).trees,
    least = (plants, z0, name) => Math.min(...plants.filter(({ kind }) => kind === name).map(({ z, size }) => Math.abs(z - z0) - (name === 'pine' ? 5 * size : 0))); // prettier-ignore
  assert.ok(least(trees, 30, 'pine') >= 3 - 0.9 - 1e-9 && least(usual, 30, 'pine') < 1, 'the pines stand back');
  assert.equal(least(trees, 30, 'ash'), least(usual, 30, 'ash'));
  assert.equal(least(trees, 90, 'pine'), least(usual, 90, 'pine'));
  assert.ok(trees.length > usual.length * 0.95);
});

test('a stand that is wrong is told in one line', () => {
  assert.throws(() => standWoods([{ ...pines, kinds: undefined }]), /stands\[0\].*kinds/);
  assert.throws(() => standWoods([{ ...pines, appart: 3 }]), /appart/);
  assert.throws(() => standWoods([{ ...pines, apart: 0 }]), /apart 0/);
});

test('neighbouring trees grow up together without changing stems, kinds or other stands', () => {
  const seed = 14,
    wood = ageSpan => standWoods([{ ...pines, ageSpan }], { seed }),
    plain = standWoods([pines], { seed }),
    grouped = wood(40),
    stems = trees => trees.map(({ x, z, kind }) => [x, z, kind]),
    gaps = trees => {
      const sizes = [];
      for (const a of trees.slice(0, 80))
        for (const b of trees) if (Math.hypot(a.x - b.x, a.z - b.z) < 8 && a !== b) sizes.push(Math.abs(a.size - b.size));
      return sizes.reduce((a, b) => a + b, 0) / sizes.length;
    };
  assert.deepEqual(wood(0), plain);
  assert.deepEqual(stems(grouped), stems(plain));
  assert.deepEqual(grouped, wood(40));
  assert.ok(grouped.every(({ size }) => size >= 0.8 && size <= 1.2));
  assert.ok(gaps(grouped) < 0.7 * gaps(plain));
});
