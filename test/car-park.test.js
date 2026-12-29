// Car parks: rows of bays beside the aisles, only where a whole one fits; cars left in them stand between the lines, nose in; the iron of a road lies by its kerbs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carPark, occupiedBays } from '../geometry/ground/car-park.js';
import { kerbIron } from '../geometry/ground/drains.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';

const lot = (long, broad) => [[0, 0], [long, 0], [long, broad], [0, broad]]; // prettier-ignore

test('a lot holds the rows its breadth has room for, and every bay lies in it', () => {
  for (const [broad, rows, room] of [
    [5.2, 1, 16],
    [11.5, 1, 16],
    [17, 2, 16],
    [33, 4, 16],
    [2.4, 1, 7],
  ]) {
    const points = lot(40, broad),
      { bays, marks } = carPark({ points });
    assert.equal(bays.length, rows * room, `${broad} m`);
    assert.ok(bays.every(({ x, z }) => insidePolygon(points, x, z)));
    assert.ok(marks.length > bays.length, 'a line on both sides of each');
  }
});

test('the aisles a map has are kept free, and what lies in the way takes its bays', () => {
  const points = lot(40, 17),
    aisles = [{ line: [[0, 8.5], [40, 8.5]], width: 6 }], // prettier-ignore
    all = carPark({ points, aisles }).bays;
  assert.equal(all.length, 32);
  assert.ok(all.every(({ z }) => Math.abs(z - 8.5) > 5));
  const some = carPark({ points, aisles, isFree: x => x > 10 }).bays;
  assert.equal(some.length, 24);
});

test('two aisles that cross share no bay', () => {
  const points = lot(40, 40),
    aisles = [{ line: [[0, 20], [40, 20]], width: 6 }, { line: [[20, 0], [20, 40]], width: 6 }], // prettier-ignore
    { bays } = carPark({ points, aisles });
  bays.forEach((one, i) => {
    for (const other of bays.slice(0, i)) assert.ok(Math.hypot(one.x - other.x, one.z - other.z) > 2.2);
  });
});

test('cars stand in their bays along them, and bar the way', () => {
  const { bays } = carPark({ points: lot(100, 17) }),
    cars = carsInBays(bays, { heightAt: () => 2, seed: 3, taken: 0.5 });
  assert.ok(cars.length > bays.length * 0.3 && cars.length < bays.length * 0.7);
  assert.deepEqual(cars, carsInBays(bays, { heightAt: () => 2, seed: 3, taken: 0.5 }));
  const solids = solidsOfCars(cars);
  cars.forEach(({ x, y, z, yaw }, i) => {
    assert.equal(y, 2);
    assert.ok(Math.abs(Math.cos(yaw)) > 0.98, 'its nose goes along the bay');
    const depths = solids[i].points.map(point => point[1]);
    assert.ok(Math.max(...depths) - Math.min(...depths) > 3, 'and so does what bars the way');
    assert.ok(insidePolygon(solids[i].points, x, z));
  });
  assert.equal(
    carsInBays(bays, { heightAt: () => 0, taken: ({ x }) => (x > 50 ? 1 : 0) }).every(({ x }) => x > 49),
    true,
  );
});

test('gullies lie at both kerbs of a road, never outside it', () => {
  const road = { line: [[0, 0], [200, 0]], width: 6 }, // prettier-ignore
    iron = kerbIron(road, { every: 20, rise: -0.1 });
  assert.ok(iron.every(({ points, rise }) => rise > -0.11 && rise < -0.08 && points.every(([, z]) => Math.abs(z) < 3)));
  const sides = new Set(iron.filter(({ points }) => points.length === 4).map(({ points }) => Math.sign(points[0][1])));
  assert.equal(sides.size, 2);
});

test('slanted rows keep the full width across a car, with its corners clear of the aisle and the lot ends', () => {
  const points = lot(40, 18),
    aisles = [
      {
        line: [
          [0, 9],
          [40, 9],
        ],
        width: 6,
      },
    ];
  for (const slant of [-Math.PI / 6, Math.PI / 8]) {
    const row = carPark({ points, aisles, slant }),
      { bays, marks } = row;
    assert.ok(bays.length > 20);
    assert.equal(marks.length, bays.length + 2);
    assert.deepEqual(carPark({ points, aisles, slant, fits: row.fits }), row);
    for (const {
      x,
      z,
      way: [dx, dz],
      yaw,
    } of bays) {
      assert.ok(Math.abs(Math.sin(yaw) - Math.sin(slant)) < 1e-9);
      assert.ok((z - 9) * dz > 0);
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const u = x + dx * 2.5 * end - dz * 1.25 * side,
            v = z + dz * 2.5 * end + dx * 1.25 * side;
          assert.ok(u >= 0 && u <= 40 && Math.abs(v - 9) >= 3 - 1e-9 && Math.abs(v - 9) <= 9);
        }
      // Neighbours share a divider. Its midpoint is abreast of the bay along the aisle.
      const edges = marks.filter(
        ({ line: [a, b] }) =>
          Math.abs((a[1] + b[1]) / 2 - z) < 1e-8 && Math.abs(b[0] - a[0] - 5 * dx) < 1e-8 && Math.abs(b[1] - a[1] - 5 * dz) < 1e-8,
      );
      for (const side of [-1, 1])
        assert.ok(edges.some(({ line: [a] }) => Math.abs((a[0] - x) * dz - (a[1] - z) * dx - side * 1.25) < 1e-8));
    }
  }
  const strip = lot(40, 2.4);
  assert.deepEqual(carPark({ points: strip, slant: 0.32 }), carPark({ points: strip }));
  assert.throws(() => carPark({ points, slant: Math.PI / 2 }), RangeError);
});

test('each row gets a repeatable number of cars, even in a short strip', () => {
  const { bays } = carPark({ points: lot(40, 2.4) });
  for (const seed of [0, 9, 52]) {
    for (const share of [0, 0.25, 0.4, 0.5, 1]) {
      const chosen = occupiedBays(bays, { share, seed });
      assert.equal(chosen.size, Math.round(share * bays.length));
      assert.deepEqual(chosen, occupiedBays(bays, { share, seed }));
      assert.ok([...chosen].every(place => bays.includes(place)));
    }
  }
  assert.notDeepEqual(occupiedBays(bays), occupiedBays(bays, { seed: 52 }));
});
