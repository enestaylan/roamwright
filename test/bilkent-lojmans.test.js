/** The staff's quarter of Bilkent: a wood as dense as it is, no stem in a wall or a road, its courts level with the land, its school with a dry yard before its steps, and bays in all its car parks. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, laidPlans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { buildCourts } from '../examples/bilkent/lojmans/courts.js';
import { buildSchool, schoolPlans } from '../examples/bilkent/lojmans/school.js';
import { PARTS, quarterPlants } from '../examples/bilkent/lojmans/wood.js';
import { homeCar, streetsOnFoot } from '../examples/bilkent/lojmans/people.js';
import { PLAIN, plainPlans } from '../examples/bilkent/outskirts.js';
import { closedPlans } from '../examples/bilkent/bodies.js';
import { PARKING, PRAYER_PARK } from '../examples/bilkent/data/map.js';
import { STAFF_HOUSES } from '../examples/bilkent/staff-quarter.js';
import { places } from '../examples/bilkent/place.js';
import { createPlaceAddresses } from '../runtime/pages/place-addresses.js';
import { carsInBays } from '../rendering/vehicles/street-traffic-view.js';
import { BAYS, FREE_BAYS, PARKED_SHARE } from '../examples/bilkent/roads.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { bareLand } from '../examples/bilkent/levels.js';
import { WALKS } from '../examples/bilkent/walks.js';
import { flightLength, stepFloors } from '../geometry/towns/house-fittings.js';
import { heightOnFloors } from '../motion/towns/foot-blocks.js';
import { footNet, joinWays, ledToStreets, waysOnFoot } from '../motion/towns/foot-net.js';
import { insidePolygon, polygonArea, polygonCentre } from '../math/plane/polygon.js';

const ground = campusGround(laidPlans),
  land = layCountry(ground),
  houses = [...HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)],
  isSoft = (x, z) => ['grass', 'soil', 'gravel', 'unpaved'].includes(land.surfaceAt(x, z)),
  { trees, low: shrubs } = quarterPlants({ isSoft, roads: ground.roads, houses });

test('the houses stand in a dense wood, and none of it in a wall or a road', () => {
  // hectares; the parts lie over one another
  const within = name => PARTS.filter(part => part.name === name).map(({ points }) => ({ points, area: Math.abs(polygonArea(points)) / 1e4 }))[0], // prettier-ignore
    perHectare = name => {
      const { points, area } = within(name);
      return trees.filter(({ x, z }) => insidePolygon(points, x, z)).length / area;
    };
  assert.ok(perHectare('the triangle of pines') > 380, `${perHectare('the triangle of pines')}`);
  assert.ok(perHectare('the bank over the great car park') > 330, `${perHectare('the bank over the great car park')}`);
  assert.ok(perHectare('the gardens') > 130, `${perHectare('the gardens')}: between houses, streets and car parks`);
  assert.ok(trees.length > 4000 && trees.length < 5500 && shrubs.length > 3000, `${trees.length} trees, ${shrubs.length} shrubs`);
  const near = houses.filter(points => points.some(([x, z]) => x > -40 && x < 430 && z < -330 && z > -960));
  const underGlass = readMapLine(HOUSES.find(({ onSlope }) => onSlope === 'glasshouse').line);
  for (const { x, z, kind } of [...trees, ...shrubs.filter(({ x, z }) => !insidePolygon(underGlass, x, z))])
    assert.ok(!near.some(points => insidePolygon(points, x, z)), `${kind} in the house at ${x.toFixed(1)}, ${z.toFixed(1)}`);
});

test('the tennis courts lie level, and their fence stands on them', () => {
  const faces = new CityFaces(),
    { panels, solids } = buildCourts(faces, land.heightAt),
    level = land.heightAt(145, -642);
  assert.equal(land.surfaceAt(137, -645), 'paint');
  for (const { foot } of panels) for (const [x, y, z] of foot) assert.ok(y - land.heightAt(x, z) < 2.3 && Math.abs(land.heightAt(x, z) - level) < 0.02, `${x}, ${z}`); // prettier-ignore
  assert.ok(solids.length > 6);
});

test('one goes up three steps into the school from its paved yard, under the canopy, and its walls stand in the ground', () => {
  const houses = schoolPlans(bareLand).map(readBuilding),
    [school, annex] = houses,
    { panels, solids } = buildSchool(new CityFaces(), land.groundAt ?? land.heightAt);
  assert.equal(school.name, 'Müzik ve Bale Okulu');
  assert.ok(Math.abs(land.heightAt(177, -742.3) - annex.y) < 0.03, `the platform at ${land.heightAt(177, -742.3)}`);
  assert.ok(Math.abs(land.heightAt(173.2, -742.3) - (annex.y - 0.48)) < 0.06, `the yard at ${land.heightAt(173.2, -742.3)}`);
  assert.equal(land.surfaceAt(173.2, -739), 'flags');
  const canopy = solids.find(({ floor, points }) => floor && insidePolygon(points, 177, -742.3));
  assert.ok(canopy.y0 - annex.y > 2.4, 'one walks under it');
  assert.ok(panels.length > 12);
  // no door over the ground by more than a step, nor under it
  for (const { doors, at, y, name } of houses)
    for (const door of doors.filter(({ isOuter }) => isOuter)) {
      const over = y - land.heightAt(at[0] + door.x, at[1] + door.z);
      assert.ok(over > -0.05 && over < 0.35, `${name}: a door ${over.toFixed(2)} m over the ground at ${(at[0] + door.x).toFixed(0)}, ${(at[1] + door.z).toFixed(0)}`); // prettier-ignore
    }
});

test('the doors of the staff lie over the finished ground, their steps lead down to it, and one comes to nearly all of them on foot', () => {
  const steps = plainPlans(bareLand).flatMap(({ fittings = [] }) => fittings.filter(({ kind }) => kind === 'doorSteps')),
    groundAt = heightOnFloors(land.heightAt, steps.flatMap(stepFloors)); // prettier-ignore
  assert.ok(steps.length > 30);
  for (const { x, y, z, ax, az, drop, deep, side } of steps) {
    const at = out => land.heightAt(x - az * out, z + ax * out),
      foot = deep + flightLength(drop) + 0.1;
    for (let out = 0.3; out < deep; out += 0.3) assert.ok(at(out) < y + 0.03, `the ground comes through the landing at ${x}, ${z}`);
    if (!side) assert.ok(Math.abs(y - drop - at(foot)) < 0.3, `steps ${(y - drop - at(foot)).toFixed(2)} m off the ground at ${x}, ${z}`);
  }
  const walks = WALKS.map(({ line, ...walk }) => ({ ...walk, line: readMapLine(line) })).filter(({ line: [[, z]] }) => z < -560),
    { links, nodes } = footNet(waysOnFoot(joinWays([...ledToStreets(walks, streetsOnFoot, 5.2), ...streetsOnFoot]), groundAt)),
    toDoors = links.filter(({ points: [[x, z]] }) =>
      walks.some(({ line: [[px, pz]], isDoors }) => isDoors && Math.hypot(px - x, pz - z) < 0.5),
    ),
    alone = toDoors.filter(({ ends }) => ends.every(end => nodes[end].links.length === 1));
  assert.ok(toDoors.length > 28 && alone.length < 6, `${alone.length} of ${toDoors.length} lead nowhere`);
});

test('the car parks of the quarter have their bays, each of them a quarter to a half full', () => {
  const at = (x0, z0, x1, z1) => BAYS.filter(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1).length;
  assert.ok(at(272, -620, 324, -450) > 150);
  assert.ok(at(284, -444, 318, -360) > 40);
  assert.ok(at(76, -577, 101, -544) > 14);
  // the far rows of the great car park stand empty too
  const homes = BAYS.filter(bay => !FREE_BAYS.includes(bay) && PARKING[bay.lot] !== PRAYER_PARK);
  assert.equal(homes.length, 2, 'two stand empty for the car that comes home');
  for (const { x, z } of homes) assert.ok(homeCar.bays.some(bay => Math.hypot(bay.x - x, bay.z - z) < 0.2));
  const cars = carsInBays(FREE_BAYS, { seed: 5, taken: PARKED_SHARE, heightAt: () => 0 });
  for (const lot of new Set(FREE_BAYS.map(bay => bay.lot))) {
    const bays = FREE_BAYS.filter(bay => bay.lot === lot),
      full = cars.filter(car => bays.some(bay => Math.hypot(car.x - bay.x, car.z - bay.z) < 0.5)).length;
    assert.ok(full >= bays.length / 4 && full <= Math.max(1, bays.length / 2), `car park ${lot}: ${full} of ${bays.length}`);
  }
});

test('the staff houses stay shut with red tiles, and the four of stone have gables beside their stairs', () => {
  const plans = closedPlans(Object.keys(BUILDINGS));
  for (const { name, line } of STAFF_HOUSES) {
    const [x, z] = polygonCentre(readMapLine(line)),
      plan = plans.find(({ at, outline }) => insidePolygon(outline.map(([ox, oz]) => [at[0] + ox, at[1] + oz]), x, z)); // prettier-ignore
    assert.ok(plan, name);
    assert.deepEqual([plan.roof.surface, plan.roof.colour], ['pantiles', 0xb08468], name);
    if (/^4[3-6]\./.test(name)) assert.equal(plan.roof.gables.length, 5, name);
  }
});

test('14. and 15. Lojman are one long house too: each half has its door at the street, a storey apart, its name and its address', () => {
  const block = closedPlans([]).filter(({ at: [x, z] }) => x > 130 && x < 192 && z > -606 && z < -570);
  assert.equal(block.length, 1, 'one house where four stood');
  const { doors } = readBuilding(block[0]),
    outer = doors.filter(({ isOuter }) => isOuter).sort((a, b) => a.x - b.x),
    addresses = createPlaceAddresses(places);
  assert.equal(outer.length, 2);
  assert.ok(Math.abs(outer[0].y - outer[1].y - 3) < 1e-6, 'the western one a storey higher');
  for (const [i, number] of [14, 15].entries()) {
    const { x, y, z, nx, nz } = outer[i],
      [atX, atZ] = [block[0].at[0] + x + nx * 2, block[0].at[1] + z + nz * 2],
      rise = block[0].y + y - land.heightAt(atX, atZ),
      place = addresses.find(`location/staff-house-${number}`);
    assert.ok(rise > -0.05 && rise < 0.4, `the land before ${number}. lies ${rise.toFixed(2)} m under its sill`);
    assert.equal(place?.name, `${number}. Lojman`);
    assert.ok(Math.abs(place.x - atX) < 12 && Math.abs(place.z + 590) < 8, `${place.name} at ${place.x}, ${place.z}`);
  }
  const at = (x0, z0, x1, z1) => BAYS.filter(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1).length;
  assert.ok(at(138, -616, 174, -609) > 11 && at(169, -573, 190, -566) > 6 && at(192, -605, 208, -567) > 20, 'three car parks round it');
});

test('12. and 13. Lojman are the two halves of one long house: each has its door, its name on the map and its address', () => {
  const block = closedPlans([]).filter(({ at: [x, z] }) => x > 25 && x < 100 && z > -662 && z < -626);
  assert.equal(block.length, 1, 'one house where four stood');
  const { doors, fronts, storeys } = readBuilding(block[0]),
    long = Math.max(...fronts.map(({ from, to }) => Math.max(from[0], to[0])));
  assert.ok(long > 62 && long < 65 && storeys.length === 5, `${long} m, four storeys and the foot in the ground`);
  assert.equal(doors.filter(({ isOuter }) => isOuter).length, 2);
  const addresses = createPlaceAddresses(places);
  for (const [number, x] of [
    [12, 80],
    [13, 47],
  ]) {
    // prettier-ignore
    const place = addresses.find(`location/staff-house-${number}`);
    assert.equal(place?.name, `${number}. Lojman`);
    assert.ok(Math.abs(place.x - x) < 8 && Math.abs(place.z + 640) < 8, `${place.name} at ${place.x}, ${place.z}`);
  }
  assert.ok(BAYS.filter(({ x, z }) => x > 41 && x < 80 && z > -673 && z < -655).length > 12, 'bays before its doors');
  assert.ok(BAYS.filter(({ x, z }) => x > 4 && x < 29 && z > -652 && z < -619).length > 9, 'along the second street');
});
