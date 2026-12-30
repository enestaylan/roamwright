/** The staff's quarter of Bilkent: a wood as dense as it is, no stem in a wall or a road, its courts level with the land, its school with a dry yard before its steps, and bays in all its car parks. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { buildCourts } from '../examples/bilkent/lojmans/courts.js';
import { buildSchool, schoolPlans } from '../examples/bilkent/lojmans/school.js';
import { PARTS, quarterPlants } from '../examples/bilkent/lojmans/wood.js';
import { PLAIN } from '../examples/bilkent/outskirts.js';
import { carsInBays } from '../rendering/vehicles/street-traffic-view.js';
import { BAYS, PARKED_SHARE } from '../examples/bilkent/roads.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { bareLand } from '../examples/bilkent/levels.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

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

test('the car parks of the quarter have their bays, each of them a quarter to a half full', () => {
  const at = (x0, z0, x1, z1) => BAYS.filter(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1).length;
  assert.ok(at(272, -620, 324, -450) > 150);
  assert.ok(at(284, -444, 318, -360) > 40);
  assert.ok(at(76, -577, 101, -544) > 14);
  const cars = carsInBays(BAYS, { seed: 5, taken: PARKED_SHARE, heightAt: () => 0 });
  for (const lot of new Set(BAYS.map(bay => bay.lot))) {
    const bays = BAYS.filter(bay => bay.lot === lot),
      full = cars.filter(car => bays.some(bay => Math.hypot(car.x - bay.x, car.z - bay.z) < 0.5)).length;
    assert.ok(full >= bays.length / 4 && full <= Math.max(1, bays.length / 2), `car park ${lot}: ${full} of ${bays.length}`);
  }
});
