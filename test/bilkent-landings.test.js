// Follow the actual ground under the visitor. At the north doors the hall floor is over a cellar.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { laidPlans, plans } from '../examples/bilkent/buildings.js';
import { RESEARCH } from '../examples/bilkent/data/research.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { buildWayRails } from '../examples/bilkent/way-rails.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { layAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids, placePrism } from '../geometry/premises/building-solids.js';
import { turnedAbout } from '../math/plane/turned.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { EYE, goTo } from './visit-building.js';

const land = layCountry(campusGround(laidPlans)),
  spaces = createSpaces({ id: 'campus', bound: 1300, ground: land.heightAt, ceiling: () => 100, waterLevel: -100 }),
  ab = plans.find(plan => plan.name === 'AB'),
  at = turnedAbout(...ab.at, ab.turn);

spaces.addSolids(spaces.worldSpace, land.solids);
addHouses(spaces, buildWayRails(new CityFaces(), land.heightAt), { room: 0.2 });
for (const plan of [plans.find(row => row.name === 'Marmara Yemekhanesi'), ab, RESEARCH.nanotam]) {
  const building = readBuilding(plan),
    outside = layAround(building, plan.around),
    field = createPrismField([...buildingSolids(building), ...outside.solids.map(placePrism(building))]);
  spaces.addOverhead(field);
  spaces.solids.add(field);
}

function bothWays(route) {
  const actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
  actor.place(...route[0], 0);
  for (const [x, z, level] of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
    assert.ok(goTo(actor, [x, z]), `blocked at ${actor.player.x}, ${actor.player.z} going to ${x}, ${z}`);
    if (level !== undefined) assert.ok(Math.abs(actor.player.y - EYE - level) < 0.12, `wrong floor at ${x}, ${z}`);
  }
}

test('Marmara’s west flight turns onto the plaza and the north flight reaches all four doors', () => {
  // Leave the full turn clear of the hedge, even where a visitor can walk through the planting.
  for (const x of [103.45, 103.9, 104.35])
    for (let z = -140.4; z >= -144; z -= 0.2) assert.ok(['flags', 'granite'].includes(land.areaAt(x, z)?.surface), `${x}, ${z}`);
  for (const z of [-142.1, -141.25, -140.4])
    bothWays([
      [110.6, z],
      [103.9, z, -5.4],
      [103.9, -145],
      [100, -146],
    ]);
  for (const offset of [-1.875, -0.625, 0.625, 1.875]) {
    const z = -185.4 + offset;
    bothWays([
      [113, z],
      [121, z, -7.4],
    ]);
  }
});

test('AB’s west flight returns around the planted bed to the flags beside NANOTAM', () => {
  for (const x of [-19.27, -18.62, -17.97])
    bothWays([
      at(-27, 14.65),
      at(x, 14.65),
      [...at(x, 21.8), 11.15],
      [...at(-21.45, 21.8), 11.15],
      at(-21.74, 28),
      at(-22.08, 34),
      at(-22.06, 37.1),
      at(-21.45, 39),
    ]);
  for (let z = 23; z < 38; z += 0.25) {
    const x = z < 34 ? -21.45 - (z - 23) * 0.057 : -22.06,
      point = at(x, z);
    assert.equal(land.areaAt(...point)?.surface, 'flags', String(point));
    assert.ok(Math.abs(land.heightAt(...point) - land.heightAt(...at(x, z + 0.25))) < 0.08, String(point));
  }
});

test('rails close the exposed edges around the AB landing', () => {
  for (const [x, z, u, v] of [
    [-18.6, 14, -18.6, 11],
    [-18.6, 21, -18.6, 24],
    [-21.4, 21.8, -23, 21.8],
  ]) {
    const actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
    actor.place(...at(x, z), 0);
    assert.ok(!goTo(actor, at(u, v)));
    assert.ok(Math.abs(actor.player.y - EYE - 11.15) < 0.1);
  }
});
