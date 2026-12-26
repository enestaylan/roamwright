import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { planMapBuildings, raiseMapBuildings } from '../geometry/maps/map-buildings.js';
import { mendMapData } from '../geometry/maps/map-check.js';
import { fillStreets } from '../geometry/maps/map-infill.js';
import { createMapGround } from '../geometry/maps/map-ground.js';
import { createOldHouses, standOldHouses } from '../geometry/maps/map-old-houses.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createNoise } from '../math/numbers/noise.js';
import { rectanglesOverlap } from '../math/plane/rectangles.js';

const rectangle = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
// A street east to west along z = 0 on ground that climbs to the north; houses on both sides of it.
const { data, faults } = mendMapData({
  heights: {
    values: Array.from({ length: 100 }, (_, k) => 30 - 2 * Math.floor(k / 10)),
    columns: 10,
    rows: 10,
    x0: -225,
    z0: -225,
    spacing: 50,
  },
  streets: [
    {
      line: [
        [-200, 0],
        [200, 0],
      ],
    },
  ],
  footprints: [
    { outline: rectangle(0, -14, 8, -4), storeys: 3 },
    { outline: rectangle(8, -14, 17, -4), height: 6 },
    // an L: its long wing along the street, its short one up the hill behind
    {
      outline: [
        [40, 4],
        [62, 4],
        [62, 12],
        [48, 12],
        [48, 24],
        [40, 24],
      ],
    },
    { outline: rectangle(80, -30, 92, -5), height: 9, kind: 'church' },
  ],
});
const place = createMapGround({ data, noise: createNoise(2) }),
  buildings = planMapBuildings({ footprints: data.footprints, place, seed: 4 });

test('buildings face their street, stand on their slope and know the walls their neighbours cover', () => {
  assert.deepEqual(faults, []);
  const [left, right, corner] = buildings;
  assert.deepEqual([left.storeys, Math.round(left.height * 10) / 10, right.storeys, right.height], [3, 8.7, 2, 6]);
  const [block] = left.blocks;
  assert.ok(Math.abs(Math.sin(block.rot)) < 1e-6 && Math.cos(block.rot) > 0.99, 'a house north of the street looks south');
  assert.ok(Math.abs(block.w - 8) < 1e-6 && Math.abs(block.d - 10) < 1e-6);
  assert.ok(Math.cos(corner.blocks[0].rot) < -0.99, 'and one south of it north');
  // the right-hand house (its -X side) leans on the left one, which is higher
  assert.ok(right.blocks[0].party[2] > 8 && right.blocks[0].party[1] === 0 && right.blocks[0].party[0] === 0);
  assert.ok(left.blocks[0].party[1] > 5.5 && left.blocks[0].party[2] === 0);
  for (const { outline, floor, found } of buildings) {
    const ground = outline.map(([x, z]) => place.heightAt(x, z));
    assert.ok(floor - found < Math.min(...ground) - 0.3, 'its foundation reaches the lowest ground about it');
  }
});

test('a plan with a corner is built as its wings, and what the data leaves out is made up the same each time', () => {
  const [, , corner] = buildings,
    ground = corner.blocks.reduce((sum, { w, d }) => sum + w * d, 0);
  assert.equal(corner.blocks.length, 2);
  assert.ok(Math.abs(ground - corner.area) < 0.06 * corner.area);
  assert.ok(!corner.measured && corner.storeys >= 1 && corner.height > 2.5);
  assert.deepEqual(planMapBuildings({ footprints: data.footprints, place, seed: 4 }), buildings);
});

test('the world chooses the maker of each building, and the old town’s gives specs the house kit builds', () => {
  const raised = raiseMapBuildings({
    buildings,
    place,
    makers: { old: createOldHouses(), glass: ({ storeys }) => ({ panes: storeys * 40 }) },
    makerOf: ({ height, index }) => (index === 2 ? null : height < 7 ? 'glass' : 'old'),
  });
  assert.deepEqual(
    raised.get('glass').map(({ made }) => made),
    [{ panes: 80 }],
  );
  const [house, church] = raised.get('old').map(({ made }) => made);
  assert.equal(house.length, 1);
  assert.deepEqual(
    church.map(({ form }) => form),
    ['gable', 'tower'],
  );
  assert.ok(church[1].z > church[0].z && church[1].h > church[0].h + church[0].rise, 'the tower stands over the street end of the nave');
  const houseKit = createHouseKit({ shapes: createUnitShapes() }),
    parts = [],
    specs = [];
  standOldHouses([...house, ...church], {
    town: { add: kind => parts.push(kind) },
    quarter: { add: (spec, ids) => specs.push([spec, ids]) },
    houseKit,
  });
  assert.equal(specs.length, 3);
  assert.ok(parts.includes('box') && parts.includes('pyr') && parts.includes('eaves'));
  const { kits } = houseKit.housesFromSpecs(structuredClone(specs.map(([spec]) => spec)));
  assert.ok(kits.some(({ position }) => position.length > 1000));
  assert.throws(() => raiseMapBuildings({ buildings, place, makers: {}, makerOf: () => 'old' }), /no maker is called "old"/);
});

test('a street without houses is lined with some, clear of it and of the measured ones', () => {
  const made = fillStreets({ data, place, quarters: [{ x: 0, z: 0, r: 150, houses: 30 }], seed: 1 });
  assert.ok(made.length > 12 && made.length <= 30, `${made.length} houses`);
  for (const { outline, madeUp } of made) {
    assert.ok(madeUp && outline.every(([, z]) => Math.abs(z) > 2.5));
    for (const { outline: other } of data.footprints)
      if (other.length === 4) assert.ok(!rectanglesOverlap(outline, other), 'none stands in a measured house');
  }
  const [building] = planMapBuildings({ footprints: made, place });
  assert.equal(building.index, -1);
});
