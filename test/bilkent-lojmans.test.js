/** The staff's quarter of Bilkent: a wood as dense as it is, no stem in a wall or a road, its courts level with the land, and bays in all its car parks. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { buildCourts } from '../examples/bilkent/lojmans/courts.js';
import { PARTS, quarterPlants } from '../examples/bilkent/lojmans/wood.js';
import { PLAIN } from '../examples/bilkent/outskirts.js';
import { BAYS, takenAt } from '../examples/bilkent/roads.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  houses = [...HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)],
  isSoft = (x, z) => ['grass', 'soil', 'gravel', 'unpaved'].includes(land.surfaceAt(x, z)),
  { trees, shrubs } = quarterPlants({ isSoft, roads: ground.roads, houses });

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
  for (const { x, z, kind } of [...trees, ...shrubs])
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

test('the car parks of the quarter have their bays, and the great ones of the odeon stand nearly empty', () => {
  const at = (x0, z0, x1, z1) => BAYS.filter(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1).length;
  assert.ok(at(272, -620, 324, -450) > 150);
  assert.ok(at(284, -444, 318, -360) > 40);
  assert.ok(at(76, -577, 101, -544) > 14);
  assert.ok(takenAt({ x: 300, z: -550 }) < 0.1 && takenAt({ x: 90, z: -560 }) > 0.4);
});
