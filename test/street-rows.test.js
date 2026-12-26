// A city laid out in rows and looked down on, the fire gone through a quarter of it, and the cliff it lies under.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshBasicMaterial } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { raiseLipCliff } from '../geometry/land/lip-cliff.js';
import { burnRows, fireOver, guttedHouse } from '../geometry/towns/burning-rows.js';
import { planStreetRows, raiseStreetRows, treesOfRows } from '../geometry/towns/street-rows.js';
import { mulberry32 } from '../math/numbers/random.js';
import { emberBeds } from '../rendering/effects/ember-beds.js';

const quarter = {
    wide: [5, 4],
    high: [5, 4],
    walls: [0x8a7a66],
    roofs: [0x5a3a30],
    roof: { high: [2, 2], along: 0.7 },
    chimney: 1,
    trees: [1, 1],
  },
  whole = { ...quarter, wide: [10, 4], whole: true },
  plan = (more = {}) =>
    planStreetRows({ across: [-100, 100], down: [0, 90], quarterAt: x => (x < 0 ? whole : quarter), random: mulberry32(5), ...more }),
  flat = () => 3;

test('the houses stand in rows along the streets, clear of what is kept clear', () => {
  const houses = plan({ standsAt: ({ x }) => (Math.abs(x) < 10 ? 0 : 1) });
  assert.ok(houses.length > 60);
  assert.ok(houses.every(({ x }) => Math.abs(x) >= 10));
  assert.deepEqual(plan(), plan(), 'the same seed lays the same town');
  // one that takes its block's full depth stands alone in it
  for (const a of houses.filter(house => house.quarter === whole))
    for (const b of houses)
      if (a !== b) assert.ok(Math.abs(a.x - b.x) > (a.wide + b.wide) / 2 - 0.5 || Math.abs(a.z - b.z) > (a.deep + b.deep) / 2 - 0.5);
});

test('each is raised as a body, a roof and a chimney, and a burnt one is not', () => {
  const houses = plan(),
    parts = { box: 0, gable: 0 },
    town = { add: part => parts[part]++, gableRoof: () => parts.gable++ };
  houses[0].burnt = 'cold';
  raiseStreetRows(town, houses, { groundAt: flat, random: mulberry32(2) });
  assert.deepEqual(parts, { box: 2 * (houses.length - 1), gable: houses.length - 1 });
  assert.ok(houses.every(({ y, high }) => y === 3 && high >= 5 && high <= 9));
  const leaves = new GB();
  treesOfRows(leaves, houses, { groundAt: flat, random: mulberry32(3) });
  assert.ok(leaves.drawn > 0 || leaves.pos.length > 0);
});

test('a fire guts the houses about its blazes, and burns on in the nearest', () => {
  const houses = plan(),
    random = mulberry32(4),
    blazes = [[40, 40]];
  burnRows(houses, { blazes, random });
  const burnt = houses.filter(house => house.burnt),
    far = house => Math.hypot(house.x - 40, house.z - 40);
  assert.ok(burnt.length > 2 && burnt.every(house => far(house) < 15));
  assert.ok(houses.some(house => house.soot < 1) && houses.every(house => far(house) < 34 || house.soot === 1));
  const stone = new GB();
  for (const house of burnt) Object.assign(house, { y: 3, high: 6 });
  const beds = burnt.map(house => guttedHouse(stone, house, { random })),
    fires = fireOver(burnt, { random });
  assert.equal(fires.filter(row => row.type === 'fire' && row.rate === 13).length, burnt.filter(house => house.burnt === 'alight').length);
  const { position } = emberBeds(beds, new MeshBasicMaterial(), [1000, 0]).geometry.attributes;
  assert.equal(position.count, 6 * beds.length);
  assert.ok(position.getX(0) > 1000);
});

test('a cliff falls from its lip to the ground before it, with high ground behind', () => {
  const rock = new GB(),
    turf = new GB(),
    noise = { fbm: () => 0.5, ridged: () => 0.45 };
  raiseLipCliff({ rock, turf }, { reach: 100, lipAt: () => 5, topAt: () => 58, groundAt: () => 3, noise, look: { columns: 4 } });
  const box = builder => {
    const { geometry } = builder.mesh(new MeshBasicMaterial());
    geometry.computeBoundingBox();
    return geometry.boundingBox;
  };
  const face = box(rock),
    high = box(turf);
  assert.deepEqual([face.min.y, face.max.y, face.min.x, face.max.x].map(Math.round), [2, 58, -100, 100]);
  assert.ok(high.min.y >= 58 && high.max.z <= 5.01 && high.min.z < -1000);
});
