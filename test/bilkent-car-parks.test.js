// Every car park of the campus has bays and cars in them, a quarter to a half: none is empty, none is full.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { LOWER_PARK, PARKING, RIDGE_ROWS } from '../examples/bilkent/data/map.js';
import { furniture } from '../examples/bilkent/furnished.js';
import { roadSheet, ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { BAYS, FREE_BAYS, onRoads, PARKED_SHARE } from '../examples/bilkent/roads.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { insidePolygon, polygonArea, stretchCrossing } from '../math/plane/polygon.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';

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

test('the bays below the ridge face both banks and leave the lanes and hatching clear', () => {
  const road = ROUND_ROADS.find(r => r.name === '1598. Cadde'),
    { isOnRoad } = roadSheet(),
    bays = FREE_BAYS.filter(({ lot }) => RIDGE_ROWS.has(PARKING[lot])),
    cars = carsInBays(FREE_BAYS, { heightAt: () => 0, seed: 5, taken: PARKED_SHARE }),
    parked = solidsOfCars(cars.filter(car => bays.some(({ x, z }) => Math.hypot(x - car.x, z - car.z) < 0.6)));
  for (const side of [-1, 1]) assert.ok(bays.some(({ way }) => side * way[0] > 0.8));
  for (const { x, z, way } of bays) {
    assert.ok(Math.abs(way[0]) > 0.8 && lineDistance(road.line, x, z) > 5, `bay at ${x}, ${z}`);
  }
  assert.ok(parked.length > 0);
  for (const { points } of parked) {
    for (const [x, z] of points) assert.ok(isOnRoad(x, z) && lineDistance(road.line, x, z) >= road.width / 2, `car at ${x}, ${z}`);
  }
  const hatching = onRoads([]).filter(
    ({ surface, line, width }) =>
      surface === 'marking' && width === 0.1 && line?.every(([x, z]) => x > 192 && x < 226 && z > -266 && z < -156),
  );
  assert.ok(new Set(hatching.map(mark => mark.colour)).size >= 2);
  for (const { line } of hatching) {
    for (const [x, z] of line) assert.ok(isOnRoad(x, z), `stripe beyond kerb at ${x}, ${z}`);
    for (const { points } of parked) {
      for (const [i, corner] of points.entries())
        assert.ok(!stretchCrossing(line[0], line[1], points.at(i - 1), corner), `stripe under car at ${corner}`);
    }
  }
});

test('the return lane on 1598 faces a raised island with two masts and clear turns', () => {
  const bays = FREE_BAYS.filter(({ lot }) => PARKING[lot] === LOWER_PARK),
    lot = readMapLine(LOWER_PARK),
    island = onRoads([]).find(area => area.surface === 'flags' && area.points?.every(point => insidePolygon(lot, ...point))),
    { surfaceAt } = layCountry(campusGround(plans)),
    masts = furniture({ standing: [], crossings: [], isFree: () => true, surfaceAt }).filter(
      ({ kind, arms, x, z }) => kind === 'roadLamp' && arms === 2 && insidePolygon(lot, x, z),
    );
  assert.ok(island?.edge && island.rise === 0);
  assert.equal(masts.length, 2);
  for (const { x, z } of masts) assert.ok(insidePolygon(island.points, x, z));
  const [a, b] = masts,
    road = ROUND_ROADS.find(({ line }) => lineDistance(line, a.x, a.z) < 5 && lineDistance(line, b.x, b.z) < 5);
  for (const [x, z] of island.points) assert.ok(lineDistance(road.line, x, z) > road.width / 2);
  assert.ok(bays.length >= 20);
  for (const side of [-1, 1]) assert.ok(bays.some(({ x, z }) => side * ((z - a.z) * a.ax - (x - a.x) * a.az) > 2));
  for (const { x, z, way } of bays) {
    assert.ok(way[1] < 0 && !insidePolygon(island.points, x, z));
    assert.ok(lineDistance(road.line, x, z) > 5);
  }
  const cars = carsInBays(bays, { heightAt: () => 0, seed: 5, taken: PARKED_SHARE });
  assert.ok(cars.length >= bays.length / 4 && cars.length <= bays.length / 2);
  for (const { points } of solidsOfCars(cars)) {
    for (const point of points) assert.ok(roadSheet().isOnRoad(...point) && !insidePolygon(island.points, ...point));
  }
});
