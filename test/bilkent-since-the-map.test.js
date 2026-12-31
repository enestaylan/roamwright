import assert from 'node:assert/strict';
import test from 'node:test';
import { lineDistance } from '../geometry/ground/path-field.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { CLEARED, NEW_HOUSES, SUN_ROOFS, TANKS, WHITE_HALLS, isUnderSunRoof } from '../examples/bilkent/data/since-the-map.js';
import { PITCHES } from '../examples/bilkent/data/beyond.js';
import { STAFF_ROWS } from '../examples/bilkent/data/staff-houses.js';
import { PLAIN } from '../examples/bilkent/outskirts.js';
import { plans } from '../examples/bilkent/buildings.js';
import { campusGround, isSoil } from '../examples/bilkent/ground.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { BAYS, LOT_LAMPS } from '../examples/bilkent/roads.js';
import { readMapLine } from '../geometry/maps/map-features.js';

const ground = campusGround(plans),
  { surfaceAt } = layCountry(ground);
const middle = points => points.reduce(([x, z], point) => [x + point[0] / points.length, z + point[1] / points.length], [0, 0]);
const mids = points => points.map((point, i) => middle([point, points[(i + 1) % points.length]]));

test('no house and no court stands where the satellite of 2026 shows bare ground', () => {
  const standing = [...PLAIN.map(({ points }) => points), ...[...STAFF_ROWS, ...PITCHES].map(({ line }) => readMapLine(line))];
  assert.ok(standing.length > 200);
  const wrong = standing.map(middle).filter(place => CLEARED.some(points => insidePolygon(points, ...place)));
  assert.deepEqual(wrong, []);
  for (const points of CLEARED) {
    const [x, z] = middle(points),
      [, , , worn] = ground.cover.at(x, z, []);
    assert.ok(isSoil(surfaceAt(x, z)) && worn > 0.6, `the lot at ${Math.round(x)}, ${Math.round(z)} is trodden bare: ${worn.toFixed(2)}`);
  }
});

test('the houses the map has not yet stand clear of all others', () => {
  const ours = new Set(NEW_HOUSES.map(({ way }) => way)),
    added = [...PLAIN.filter(({ way }) => ours.has(way)).map(({ points }) => points), ...WHITE_HALLS];
  assert.equal(added.length, NEW_HOUSES.length + WHITE_HALLS.length);
  for (const points of added)
    for (const other of [...PLAIN.map(row => row.points), ...WHITE_HALLS]) {
      if (other === points) continue;
      const inside =
        [...points, ...mids(points)].some(at => insidePolygon(other, ...at)) ||
        [...other, ...mids(other)].some(at => insidePolygon(points, ...at));
      assert.ok(!inside, `the house at ${middle(points).map(Math.round)} cuts the one at ${middle(other).map(Math.round)}`);
    }
});

test('the roofs of sun panels cover parked cars, and no lamp runs through them', () => {
  const covered = BAYS.filter(({ x, z }) => SUN_ROOFS.some(({ line, deep }) => lineDistance(line, x, z) < deep / 2));
  assert.ok(covered.length > 80, `${covered.length} cars stand under the roofs`);
  assert.deepEqual(
    LOT_LAMPS.filter(({ x, z }) => isUnderSunRoof(x, z)),
    [],
  );
});

test('the tanks stand clear of the houses, on ground laid for them', () => {
  for (const { x, z, radius } of TANKS) {
    assert.ok(PLAIN.every(({ points }) => !insidePolygon(points, x, z) && lineDistance([...points, points[0]], x, z) > radius));
    assert.notEqual(surfaceAt(x, z), undefined);
  }
});
