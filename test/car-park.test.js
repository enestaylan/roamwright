// Car parks: rows of bays beside the aisles, only where a whole one fits; cars left in them stand between the lines, nose in; the iron of a road lies by its kerbs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carPark } from '../geometry/ground/car-park.js';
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

test('parallel bays on both sides of a mapped aisle face along it, also from recorded fits', () => {
  const lotPlan = {
    points: lot(24, 12),
    aisles: [
      {
        line: [
          [0, 6],
          [24, 6],
        ],
        width: 5,
      },
    ],
    parallel: true,
  };
  const parked = carPark(lotPlan);
  assert.equal(parked.bays.length, 8);
  for (const {
    yaw,
    way: [x, z],
  } of parked.bays) {
    assert.equal(Math.abs(x), 1);
    assert.ok(Math.abs(z) < 1e-6 && Math.abs(Math.sin(yaw) - x) < 1e-6);
  }
  assert.deepEqual(carPark({ ...lotPlan, fits: parked.fits }), parked);
});

test('the blue field of a parallel bay lies along the parked car', () => {
  const { bays, marks } = carPark({
    points: lot(24, 12),
    aisles: [
      {
        line: [
          [0, 6],
          [24, 6],
        ],
        width: 5,
      },
    ],
    parallel: true,
    isKept: ({ x, z }) => x < 6 && z > 6,
  });
  const kept = bays.filter(bay => bay.isKept),
    fields = marks.filter(mark => mark.width > 1);
  assert.equal(kept.length, 1);
  assert.equal(fields.length, 1);
  const [
    {
      line: [[x0, z0], [x1, z1]],
      width,
    },
  ] = fields;
  assert.ok(width > 2 && width < 2.4);
  assert.ok(Math.abs(x1 - x0) > 5 && Math.abs(z1 - z0) < 1e-6);
  assert.ok(Math.abs((x0 + x1) / 2 - kept[0].x) < 1e-6 && Math.abs(z0 - kept[0].z) < 1e-6);
});
