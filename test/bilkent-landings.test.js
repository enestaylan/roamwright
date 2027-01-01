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
    assert.ok(goTo(actor, [x, z]), `blocked going to ${x}, ${z}`);
    if (level !== undefined) assert.ok(Math.abs(actor.player.y - EYE - level) < 0.12, `wrong floor at ${x}, ${z}`);
  }
}

test('Marmara’s west flight turns onto the plaza and the north flight reaches all four doors', () => {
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

test('AB’s west flight turns beside the red screen', () => {
  for (const x of [-19.27, -18.62, -17.97]) bothWays([at(-27, 14.65), at(x, 14.65), [...at(x, 21.8), 11.15]]);
});
