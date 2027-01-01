// Car parks: rows of bays beside the aisles, only where a whole one fits; cars left in them stand between the lines, nose in; the iron of a road lies by its kerbs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carPark } from '../geometry/ground/car-park.js';
import { kerbIron } from '../geometry/ground/drains.js';
import { vehicleKind } from '../geometry/vehicles/vehicle-kinds.js';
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

test('a bent strip beside a road has its cars one behind another along it, and a lot its lane leaves no room in lays its bays along the border', () => {
  const arc = r => Array.from({ length: 13 }, (_, i) => [r * Math.cos((i / 12) * 1.4), r * Math.sin((i / 12) * 1.4)]),
    bent = carPark({ points: [...arc(40), ...arc(43).reverse()] }).bays;
  assert.ok(bent.length > 6, `${bent.length} along the bend`);
  for (const { x, z, yaw } of bent) assert.ok(Math.abs(Math.sin(yaw) * x + Math.cos(yaw) * z) < 3, 'they stand along it');
  const askew = { points: lot(40, 9), aisles: [{ line: [[0, 0], [40, 9]], width: 4 }] }, // prettier-ignore
    { bays, fits } = carPark(askew);
  assert.ok(bays.length > 4, `${bays.length} beside the lane`);
  assert.deepEqual(carPark({ ...askew, fits }).bays, bays, 'laid again as it was noted');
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

test('no car stands past the end of its bay, whichever kind it is and however it slipped', () => {
  const { bays } = carPark({ points: lot(60, 18), bay: [2.5, 5], lot: 0 }), // prettier-ignore
    cars = [1, 2, 3, 4, 5].flatMap(seed => carsInBays(bays, { heightAt: () => 0, seed, taken: 1 }));
  assert.ok(cars.length > 100);
  for (const { name, x, z, yaw } of cars) {
    const near = bays.reduce((best, bay) => (Math.hypot(bay.x - x, bay.z - z) < Math.hypot(best.x - x, best.z - z) ? bay : best)),
      slip = Math.abs((x - near.x) * Math.sin(yaw) + (z - near.z) * Math.cos(yaw)),
      spare = Math.max(0, near.deep - vehicleKind(name).street.length) / 2;
    assert.ok(slip <= spare + 0.02, `a ${name} ${slip.toFixed(2)} m along`);
  }
});

test('a car stands on its four wheels where the ground slopes, and nobody parks where it is steep', () => {
  const bays = carPark({ points: lot(100, 17) }).bays.map(bay => ({ ...bay, lot: 0 })),
    slopes = (x, z) => 0.1 * x - 0.06 * z,
    cars = carsInBays(bays, { heightAt: slopes, taken: 0.4 });
  assert.ok(cars.length > 10);
  for (const { x, y, z, yaw, pitch, bank } of cars)
    for (const [ahead, left] of [[1.3, 0.7], [1.3, -0.7], [-1.3, 0.7], [-1.3, -0.7]]) {
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
        under = slopes(x + sin * ahead + cos * left, z + cos * ahead - sin * left);
      assert.ok(Math.abs(y + Math.tan(pitch) * ahead + (Math.tan(bank) / Math.cos(pitch)) * left - under) < 1e-9);
    }
  const half = carsInBays(bays, { heightAt: x => (x > 50 ? 0.5 * x : 0), taken: [0.25, 0.5] });
  assert.ok(half.length > 10 && half.every(({ x }) => x < 52));
  assert.equal(carsInBays(bays, { heightAt: x => x, taken: [0.25, 0.5] }).length, 1, 'but no car park is left empty');
}); // prettier-ignore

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

test('parallel bays follow a directed kerb around the bend and keep the cars facing traffic', () => {
  const kerb = [
      [0, 0],
      [17, 0],
      [34, 4],
    ],
    points = [...kerb, [34, 6.5], [17, 2.5], [0, 2.5]];
  const { bays, fits, marks } = carPark({ points, kerb, bay: [5.6, 2.3] });
  assert.equal(bays.length, 6);
  assert.ok(marks.length >= 7);
  const unmarked = carPark({ points, kerb, bay: [5.6, 2.3], paint: 0 });
  assert.deepEqual(unmarked.bays, bays);
  assert.equal(unmarked.marks.length, 0);
  assert.deepEqual(carPark({ points, kerb, bay: [5.6, 2.3], fits }).bays, bays);
  for (const { x, z, way, yaw } of bays) {
    assert.ok(insidePolygon(points, x, z));
    assert.ok(way[0] > 0.95 && (x < 17 ? Math.abs(way[1]) < 1e-6 : way[1] > 0.2));
    assert.ok(Math.abs(Math.sin(yaw) - way[0]) < 1e-6);
  }
  const cars = carsInBays(bays, { heightAt: () => 0, taken: 1, backed: 1 });
  assert.ok(cars.every(({ yaw }) => Math.sin(yaw) > 0.94));
  const inferred = carPark({ points: lot(36, 2.4) }).bays;
  assert.ok(inferred.length && inferred.every(({ way, yaw }) => Math.abs(Math.sin(yaw) - way[0]) < 1e-6));
});

test('even interleaved lots keep their own share of cars in unevenly spaced bays', () => {
  const bays = Array.from({ length: 45 }, (_, i) => ({ x: i * 6, z: 0, yaw: 0, lot: i === 44 ? 3 : i < 8 ? i % 2 : 2 }));
  const park = seed => carsInBays(bays, { heightAt: () => 0, seed, taken: [0.25, 0.5] }).map(({ x }) => Math.round(x / 6));
  const choices = new Set();
  for (let seed = 1; seed <= 16; seed++) {
    const indices = park(seed);
    assert.deepEqual(indices, park(seed));
    for (const lot of [0, 1, 2, 3]) {
      const size = bays.filter(b => b.lot === lot).length,
        used = indices.filter(i => bays[i].lot === lot).length;
      assert.ok(used >= size / 4 && used <= Math.max(1, size / 2));
    }
    choices.add(indices.join());
  }
  assert.ok(choices.size > 12);
});

test('a driver can wait in a designated car without changing the next bay', () => {
  const bays = [0, 6].map(x => ({ x, z: 0, yaw: 0, directed: true })),
    options = { heightAt: (x, z) => 0.05 * z, taken: 1, backed: 1 },
    [, neighbour] = carsInBays(bays, options),
    [cab, next] = carsInBays([{ ...bays[0], vehicle: 'taxi', crew: 1 }, bays[1]], options);
  assert.equal(cab.name, 'taxi');
  assert.equal(cab.look.crew, 1);
  assert.ok(Math.abs(cab.yaw) < 0.05 && cab.pitch > 0.04);
  assert.equal(next.look.crew, 0);
  assert.deepEqual(next, neighbour);
});

test('a quieter lot leaves the same cars, colours and bays in every other lot', () => {
  const bays = ['first', 'middle', 'last'].flatMap((lot, row) =>
      Array.from({ length: 20 }, (_, i) => ({ x: i * 3, z: row * 10, yaw: 0, lot })),
    ),
    settings = { heightAt: () => 0, seed: 5, taken: [0.4, 0.6] },
    usual = carsInBays(bays, settings),
    quiet = carsInBays(bays, { ...settings, byLot: new Map([['middle', [0.25, 0.25]]]) }),
    other = car => Math.abs(car.z - 10) > 2;
  assert.equal(quiet.filter(car => !other(car)).length, 5);
  assert.deepEqual(quiet.filter(other), usual.filter(other));
  assert.throws(() => carsInBays(bays, { ...settings, byLot: new Map([['last', [0.7, 0.1]]]) }), RangeError);
});
