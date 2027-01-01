// Every car park of the campus has bays and cars in them, a quarter to two fifths: none is empty, none is full.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { WORKS_WIRE } from '../examples/bilkent/data/dry-ground.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildMeshFence } from '../geometry/towns/mesh-fence.js';
import { boomSolids } from '../geometry/towns/parking-boom.js';
import { BOOMS } from '../examples/bilkent/data/parking-barriers.js';
import { buildThings } from '../examples/bilkent/things.js';
import { rectangleCorners, rectanglesOverlap } from '../math/plane/rectangles.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { heldHeights } from '../geometry/ground/ground-heights.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { LOWER_PARK, PARKING, RIDGE_ROWS, WORKS_PARK } from '../examples/bilkent/data/map.js';
import { furniture } from '../examples/bilkent/furnished.js';
import { roadSheet, ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { coffeeGrounds } from '../examples/bilkent/coffee-house/grounds.js';
import { GATE_PARK } from '../examples/bilkent/data/side-drives.js';
import { BAYS, FREE_BAYS, GATE_BAYS, PARKED_BY_LOT, onRoads, PARKED_SHARE } from '../examples/bilkent/roads.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { insidePolygon, polygonArea, stretchCrossing } from '../math/plane/polygon.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';

const ground = campusGround(laidPlans),
  { heightAt, surfaceAt, worked } = layCountry(ground);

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

test('the south-east kerb at Mescit follows the aisle across the last row of bays', () => {
  const drawn = heldHeights(worked, ground.cell);
  // A shallow hollow over many bays can pass the six-metre check at every point along the kerb.
  for (let x = 232.5; x <= 269.5; x += 0.5) {
    const rise = drawn(x, 309.8) - drawn(x, 301.6);
    assert.ok(Math.abs(rise) < 0.05, `at x=${x} the kerb is ${rise.toFixed(3)} m above the aisle`);
  }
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

test('each dormitory car park has a quarter to two fifths of its bays taken on the slope', () => {
  const parked = carsInBays(FREE_BAYS, { heightAt, seed: 5, taken: PARKED_SHARE }),
    lots = Map.groupBy(FREE_BAYS, bay => bay.lot);
  let count = 0;
  for (const [lot, bays] of lots) {
    if (!bays.some(({ x, z }) => x >= -340 && x <= 60 && z >= 396 && z <= 680)) continue;
    const taken = bays.filter(({ x, z }) => parked.some(car => Math.hypot(x - car.x, z - car.z) < 0.6)).length;
    assert.ok(taken >= bays.length / 4 && taken <= bays.length * 0.4, `car park ${lot}: ${taken} of ${bays.length}`);
    count++;
  }
  assert.ok(count > 1);
});

test('the return lane on 1598 faces a raised island with two masts and clear turns', () => {
  const bays = FREE_BAYS.filter(({ lot }) => PARKING[lot] === LOWER_PARK),
    lot = readMapLine(LOWER_PARK),
    island = onRoads([]).find(area => area.surface === 'flags' && area.points?.every(point => insidePolygon(lot, ...point))),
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

test('the works car park has painted, occupied rows around the earth yard and a clear gate', () => {
  const bays = FREE_BAYS.filter(({ lot }) => PARKING[lot] === WORKS_PARK),
    cars = carsInBays(FREE_BAYS, { heightAt, seed: 5, taken: PARKED_SHARE }).filter(car =>
      bays.some(({ x, z }) => Math.hypot(car.x - x, car.z - z) < 0.6),
    ),
    stripes = onRoads([]).filter(({ surface, width, line }) => surface === 'marking' && width === 0.12 && line);
  // Counting the whole lot hid an empty western apron behind the long row on 7. Cadde.
  for (const [x0, z0, x1, z1] of [
    [-283, 119, -243, 127],
    [-239, 145, -228, 185],
    [-275, 258, -226, 277],
  ]) {
    const within = ({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1;
    assert.ok(cars.some(within), `no cars by ${x0},${z0}`);
    assert.ok(stripes.filter(({ line }) => line.some(([x, z]) => within({ x, z }))).length >= 5, `no row by ${x0},${z0}`);
  }
  assert.equal(surfaceAt(-260, 165), 'soil');
  for (const { x, z } of bays) assert.ok(Math.abs(z - 254) > 5, `blocked gate at ${x},${z}`);
  for (const { points } of solidsOfCars(cars))
    for (const [x, z] of points) assert.ok(roadSheet().isOnRoad(x, z), `car off asphalt at ${x},${z}`);
});

test('the works car park has separate passages and the open leaves miss even empty bays', () => {
  const { solids } = buildMeshFence(new CityFaces(), { ...WORKS_WIRE, heightAt }),
    blocked = outline => solids.some(({ points }) => rectanglesOverlap(points, outline));
  for (const [z, width, surface] of [
    [253, 1.1, 'setts'],
    [257.55, 2.7, 'asphalt'],
  ]) {
    assert.equal(surfaceAt(-199.5, z), surface);
    assert.ok(!blocked(rectangleCorners(-199.5, z, 5, width, 0)), `blocked at ${z}`);
  }
  for (const z of [251, 255, 261]) assert.ok(blocked(rectangleCorners(-199.5, z, 5, 0.2, 0)), `missing panel at ${z}`);
  for (const { x, z, way } of FREE_BAYS.filter(({ lot }) => PARKING[lot] === WORKS_PARK)) {
    if (x < -208 || z < 217 || z > 293) continue;
    assert.ok(!blocked(rectangleCorners(x, z, 5, 2.5, Math.atan2(-way[1], way[0]))), `fence in bay at ${x},${z}`);
  }
});

test('no car park has room for a whole double row left unmarked in its middle', () => {
  // A 16 m radius fits two ranks of five-metre bays on either side of a six-metre aisle, with room to turn.
  const room = 16;
  for (const [lot, points] of PARKING.map(readMapLine).entries()) {
    const xs = points.map(([x]) => x),
      zs = points.map(([, z]) => z),
      rim = [...points, points[0]];
    for (let x = Math.min(...xs) + room; x < Math.max(...xs) - room; x += 4)
      for (let z = Math.min(...zs) + room; z < Math.max(...zs) - room; z += 4) {
        if (!insidePolygon(points, x, z) || lineDistance(rim, x, z) < room) continue;
        assert.ok(
          BAYS.some(bay => Math.hypot(bay.x - x, bay.z - z) < room),
          `empty car park ${lot} at ${x},${z}`,
        );
      }
  }
});

test('parking barriers stand off the asphalt, clear every bay and leave a walk around the west drive', () => {
  const { isOnRoad } = roadSheet(),
    { solids } = buildThings(new CityFaces(), heightAt),
    at = (x, z) => solids.filter(({ points }) => insidePolygon(points, x, z));
  for (const boom of BOOMS) {
    const [cabinet, fork, arm] = boomSolids({ ...boom, y: heightAt(boom.x, boom.z) });
    for (const foot of [cabinet, fork]) {
      assert.ok(
        foot.points.every(([x, z]) => !isOnRoad(x, z)),
        'support on the carriageway',
      );
      assert.ok(solids.some(({ points }) => points.length === 4 && rectanglesOverlap(points, foot.points)));
    }
    for (const { x, z, way } of BAYS) {
      if (Math.hypot(boom.x - x, boom.z - z) > boom.long + 4) continue;
      const bay = rectangleCorners(x, z, 5, 2.5, Math.atan2(-way[1], way[0]));
      assert.ok(![cabinet, fork, arm].some(({ points }) => rectanglesOverlap(bay, points)), `barrier in bay at ${x},${z}`);
    }
  }
  const bars = at(-185.9, 175.777);
  assert.ok(bars.some(({ y0, y1 }) => y0 > heightAt(-185.9, 175.777) + 0.7 && y1 - y0 < 0.1));
  assert.ok(!solids.some(({ points }) => rectanglesOverlap(points, rectangleCorners(-189.55, 175.9, 1.2, 2, 0))));
  assert.equal(at(-180.4, 210.25).length, 0); // SL2
});

// (its asphalt ran into the road's and the refuge's: forty metres of it with neither kerb nor bay)
test('a kerb parts the car park by Education from the ring road and from 8. Cadde, but where one drives in', () => {
  const { isOnRoad } = roadSheet(),
    isParted = ([ax, az], [bx, bz]) =>
      Array.from({ length: 40 }, (_, i) => i / 39).some(share => !isOnRoad(ax + (bx - ax) * share, az + (bz - az) * share));
  for (let x = 156; x <= 175; x++) assert.ok(isParted([x, 136], [x, 144]), `open to the ring road at x ${x}`);
  for (let z = 62; z < 112; z++) assert.ok(isParted([134, z], [144.5, z]), `open to 8. Cadde at z ${z}`);
  assert.ok(BAYS.filter(({ x, z }) => x > 138 && x < 182 && z > 45 && z < 141).length > 65);
});

test('the bed of the roundabout is small and round, pale at its rim and earth within', () => {
  const [x, z] = [-171.5, 346.4];
  for (const turn of [0, 1, 2, 3, 4, 5, 6])
    assert.deepEqual([2.6, 3.3, 5].map(out => surfaceAt(x + Math.cos(turn) * out, z + Math.sin(turn) * out)), ['setts', 'asphalt', 'asphalt']); // prettier-ignore
  assert.deepEqual(
    [0.3, 1.3, 2.4].map(out => surfaceAt(x + out, z)),
    ['setts', 'soil', 'setts'],
  );
  assert.ok(heightAt(x, z) - heightAt(x + 2.8, z) > 0.2, 'no dome');
});

test('the east gate has cars on both sides of the aisle but none across its entrance', () => {
  const earlier = [...FREE_BAYS, ...coffeeGrounds.bays],
    settings = { seed: 5, taken: PARKED_SHARE, heightAt },
    cars = carsInBays([...earlier, ...GATE_BAYS], { ...settings, byLot: PARKED_BY_LOT }),
    here = cars.filter(({ x, z }) => insidePolygon(GATE_PARK.points, x, z));
  assert.equal(cars.length, carsInBays(earlier, settings).length);
  assert.ok(here.some(c => c.x < 1375) && here.some(c => c.x > 1378));
  for (const { points } of solidsOfCars(here)) {
    for (const [x, z] of points) {
      assert.ok(insidePolygon(GATE_PARK.points, x, z));
      assert.ok(x > 1378 || (x < 1375 && z < 45.5));
    }
  }
});
