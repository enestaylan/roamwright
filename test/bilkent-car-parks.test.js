// Every car park of the campus has bays and cars in them, a quarter to a half: none is empty, none is full.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PARKING } from '../examples/bilkent/data/map.js';
import { BAYS, PARKED_SHARE } from '../examples/bilkent/roads.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { carsInBays } from '../rendering/vehicles/street-traffic-view.js';

test('no car park is without cars, and none is full', () => {
  const cars = carsInBays(BAYS, { heightAt: () => 0, seed: 5, taken: PARKED_SHARE }),
    outlines = PARKING.map(readMapLine),
    bays = outlines.map(points => BAYS.filter(({ x, z }) => insidePolygon(points, x, z))),
    without = bays.flatMap((of, lot) => (of.length ? [] : [lot]));
  // (three slips of asphalt that a road all but covers)
  assert.ok(without.length <= 3, `without bays: ${without}`);
  for (const lot of without) assert.ok(Math.abs(polygonArea(outlines[lot])) < 170, `car park ${lot} has none`);
  bays.forEach((of, lot) => {
    const taken = cars.filter(car => of.some(({ x, z }) => Math.hypot(car.x - x, car.z - z) < 0.6)).length;
    if (!of.length || of[0].lot !== lot) return; // (two single spaces share one count)
    assert.ok(taken > 0, `car park ${lot} is empty`);
    if (of.length > 2) assert.ok(taken < of.length, `car park ${lot} is full`);
    if (of.length > 30) assert.ok(taken > of.length * 0.15 && taken < of.length * 0.6, `car park ${lot}: ${taken} of ${of.length}`);
  });
  assert.ok(cars.length > BAYS.length * 0.22 && cars.length < BAYS.length * 0.5, `${cars.length} of ${BAYS.length}`);
});
