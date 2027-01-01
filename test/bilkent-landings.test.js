// Follow the actual ground under the visitor. At the north doors the hall floor is over a cellar.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { laidPlans, plans } from '../examples/bilkent/buildings.js';
import { RESEARCH } from '../examples/bilkent/data/research.js';
import { RED_HEDGE } from '../examples/bilkent/green/layout.js';
import { GREEN_ROUNDED } from '../examples/bilkent/green/things.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { bareLand } from '../examples/bilkent/levels.js';
import { plainPlans } from '../examples/bilkent/outskirts.js';
import { FREE_BAYS } from '../examples/bilkent/roads.js';
import { buildWayRails } from '../examples/bilkent/way-rails.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { solidsAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { closedSquares } from '../geometry/premises/closed-squares.js';
import { turnedAbout } from '../math/plane/turned.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';
import { EYE, goTo } from './visit-building.js';

const land = layCountry(campusGround(laidPlans)),
  spaces = createSpaces({ id: 'campus', bound: 1300, ground: land.heightAt, ceiling: () => 100, waterLevel: -100 }),
  ab = plans.find(plan => plan.name === 'AB'),
  at = turnedAbout(...ab.at, ab.turn);

spaces.addSolids(spaces.worldSpace, land.solids);
addHouses(spaces, buildWayRails(new CityFaces(), land.heightAt), { room: 0.2 });
const [block] = closedSquares(plainPlans(bareLand).filter(plan => plan.name === '36. Lojman')),
  bays = FREE_BAYS.filter(
    ({ x, z }) => Math.hypot(x + 181, z - 143) < 22 || Math.hypot(x - 82, z - 12) < 12 || Math.hypot(x - 34, z + 671) < 16,
  ),
  cars = carsInBays(bays, { heightAt: land.heightAt, taken: 1 });
addHouses(spaces, [...block.houses, ...solidsOfCars(cars)], { room: 0.2 });
spaces.solids.add(createPrismField(block.steps));
for (const plan of [
  plans.find(row => row.name === 'Marmara Yemekhanesi'),
  ab,
  RESEARCH.nanotam,
  laidPlans.find(row => row.name.endsWith('(FF)')),
  plans.find(row => row.name === 'L Binası'),
]) {
  const building = readBuilding(plan),
    outside = solidsAround(plan, plan.around ?? {}, { planter: ({ box }) => [box.wide, box.deep] }),
    field = createPrismField([...buildingSolids(building), ...outside]);
  spaces.addOverhead(field);
  spaces.solids.add(field);
}

function bothWays(route, tolerance) {
  const actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
  actor.place(...route[0], 0);
  for (const [x, z, level] of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
    assert.ok(goTo(actor, [x, z], { tolerance }), `blocked at ${actor.player.x}, ${actor.player.z} going to ${x}, ${z}`);
    if (level !== undefined) assert.ok(Math.abs(actor.player.y - EYE - level) < 0.12, `wrong floor at ${x}, ${z}`);
  }
}

test('Marmara’s west flight turns onto the plaza and the north flight reaches all four doors', () => {
  // Leave the full turn clear of the hedge, even where a visitor can walk through the planting.
  for (const x of [103.45, 103.9, 104.35])
    for (let z = -140.4; z >= -144; z -= 0.2) assert.ok(['flags', 'granite'].includes(land.areaAt(x, z)?.surface), `${x}, ${z}`);
  for (const side of [-1, 0, 1]) {
    const z = -141.25 + side * 0.85,
      x = 103.9 - side * 0.2;
    assert.ok(x - RED_HEDGE.line.at(-1)[0] > RED_HEDGE.width / 2 + 0.3);
    for (const sign of GREEN_ROUNDED) assert.ok(Math.hypot(sign.x - x, sign.z - (-145 + side * 0.32)) > sign.r + 0.3);
    bothWays(
      [
        [110.6, z],
        [x, z, -5.4],
        [x, -145 + side * 0.32],
        [100, -146 + side * 0.32],
      ],
      0.08,
    );
  }
  for (const offset of [-1.875, -0.625, 0.625, 1.875]) {
    const z = -185.4 + offset;
    bothWays(
      [
        [113, z],
        [116.5, z, -7.365],
        [118.4, z, -7.365],
        [121, z, -7.4],
      ],
      0.08,
    );
  }
});

test('AB’s west flight returns around the planted bed to the flags beside NANOTAM', () => {
  for (const side of [-1, 0, 1]) {
    // The flags narrow to a metre at the flue. Leave room for a 30 cm radius on each track.
    const x = -18.62 + side * 0.65,
      z = 21.8 + side * 0.44,
      foot = 14.65 + side * 1.2;
    bothWays(
      [
        at(-27, foot),
        at(x, foot),
        [...at(x, z), 11.15],
        [...at(-21.45 + side * 0.25, z), 11.15],
        at(-21.74 + side * 0.2, 28),
        at(-22.08 + side * 0.14, 34.3),
        at(-22.045 + side * 0.14, 36.94),
        at(-21.45 + side * 0.14, 39),
      ],
      0.08,
    );
  }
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
    [-20, 21.8, -20, 24],
    [-17.85, 21.8, -17.85, 24],
    [-18.6, 21, -18.6, 24],
    [-21.4, 21.8, -23, 21.8],
  ]) {
    const actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
    actor.place(...at(x, z), 0);
    assert.ok(!goTo(actor, at(u, v)));
    assert.ok(Math.abs(actor.player.y - EYE - 11.15) < 0.1);
  }
});

test('the east court of L opens out between the wings and leads back to the aisle', () => {
  for (const side of [-0.6, 0, 0.6]) {
    bothWays([
      [82.3 + side, 16.7],
      [82.5 + side, 7],
      [82.6 + side, 0],
      [82.75 + side, -6],
      [82.85 + side * 2, -11],
      [83 + side, -17],
    ]);
    for (let z = -17; z <= 16.7; z += 0.25) {
      const x = 82.3 + (16.7 - z) * 0.02 + side;
      const surface = land.surfaceAt(x, z);
      if (z < 8) assert.equal(surface, 'flags', String([x, z]));
      else assert.ok(['flags', 'asphalt', 'marking', 'granite'].includes(surface), String([x, z, surface]));
    }
  }
  for (const x of [81, 84.6]) assert.equal(land.surfaceAt(x, -11), 'flags');
});

test('the woodland walk passes 36. Lojman and climbs the bank to the pavement on 2. Sokak', () => {
  for (const side of [-0.55, 0, 0.55]) {
    bothWays([
      [17.1 + side, -701.5],
      [25.3 + side, -693.4],
      [27.6 + side, -695.7],
      [36.3 + side, -687.5],
      [37.3 + side, -685.9],
      [40.1 + side, -680.5],
      [40.66 + side, -679.42],
      [41 + side, -675.8],
      [37.3, -673.7],
    ]);
    // The last steps take the rise of the bank. A player can also scale a steep slope, so test the grade beyond them.
    const heights = [];
    for (let i = 0; i <= 16; i++) {
      const x = 40.66 + side + 0.34 * (i / 16),
        z = -679.42 + 3.62 * (i / 16);
      assert.equal(land.surfaceAt(x, z), 'flags', String([x, z]));
      heights.push(land.heightAt(x, z));
    }
    assert.ok(Math.abs(heights[0] - land.heightAt(37.3, -686.4)) > 2.3, String(heights));
    assert.ok(Math.max(...heights) - Math.min(...heights) < 0.3, String(heights));
    for (let i = 0; i <= 40; i++) {
      const x = 37.3 + side + 2.8 * (i / 40),
        z = -685.9 + 5.4 * (i / 40);
      const surface = land.surfaceAt(x, z);
      assert.ok(['flags', 'granite', 'stone'].includes(surface), String([x, z, surface]));
    }
  }
});

test('at FF walk under the café bridge and up beside the round terrace, then back', () => {
  for (const offset of [-0.65, 0, 0.65]) {
    bothWays([
      [-9.35, 370.5 + offset],
      [-3.9, 370.6 + offset, 14.94],
      [0.45, 370.74 + offset, 15.56],
      [9.14, 371 + offset, 17.42],
    ]);
    bothWays([
      [-9.4, 370.5],
      [-10.4 + offset, 377],
      [-10.5 + offset, 380.8],
      [-10.6 + offset, 387.5],
      [-10.6 + offset, 393.5, 20.26],
      [-10 + offset, 395.1, 20.26],
    ]);
  }
});
