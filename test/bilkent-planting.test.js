// What grows and stands on the campus of examples/bilkent, and what is kept clear of it: stairs, landings and the slabs at their feet.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import { furniture } from '../examples/bilkent/furnished.js';
import { campusGround, crossings, doorsOfCampus, isSoil, isSwept } from '../examples/bilkent/ground.js';
import { lowPlaces, treePlaces } from '../examples/bilkent/planting.js';
import { KERB_WIDTH } from '../examples/bilkent/road-looks.js';
import { LOT_TREES, weedsByRoads } from '../examples/bilkent/roads.js';
import { ROUNDED } from '../examples/bilkent/things.js';
import { layCountry } from '../geometry/ground/laid-country.js';

const campus = layCountry(campusGround(plans)),
  isOpen = (x, z) => isSoil(campus.surfaceAt(x, z)),
  furnished = furniture({ standing: ROUNDED, crossings: crossings(), isFree: isOpen }),
  clear = [
    ...[...furnished, ...ROUNDED].map(({ x, z }) => ({ x, z, r: 2 })),
    ...crossings().map(({ x, z }) => ({ x, z, r: 7 })),
    ...doorsOfCampus().map(({ x, z, nx, nz }) => ({ x: x + nx * 2.2, z: z + nz * 2.2, r: 3.6 })),
  ],
  listOf = numbers => Array.from({ length: numbers.length / 5 }, (_, i) => ({ x: numbers[i * 5], z: numbers[i * 5 + 2] })),
  trees = listOf(treePlaces(isOpen, 11, clear)),
  low = lowPlaces(isOpen, 11, clear),
  onStairs = ({ x, z }) => isSwept(campus.surfaceAt(x, z)) || !!campus.areaAt(x, z)?.stepAt,
  say = ({ x, z }) => `${campus.surfaceAt(x, z)} at ${x.toFixed(1)}, ${z.toFixed(1)}`;

test('no shrub, sign or post stands on a stair, a landing or the slabs before a door', () => {
  assert.deepEqual(low.filter(onStairs).map(say), []);
  assert.deepEqual(furnished.filter(onStairs).map(say), []);
});

test('the shrubs grow in grass and earth, and the woods and the greens are as thick as they were', () => {
  assert.deepEqual(low.filter(({ x, z }) => !isOpen(x, z)).map(say), []);
  // the trees seen one by one in the photographs and those of the car parks stand where they are told
  const paved = trees.filter(({ x, z }) => !isOpen(x, z) && !LOT_TREES.some(tree => Math.hypot(tree.x - x, tree.z - z) < 0.1));
  assert.ok(paved.length < 60, `${paved.length} trees on paving`);
  assert.ok(trees.length > 21000 && low.length > 10000, `${trees.length} trees, ${low.length} shrubs`);
});

test('the weeds along a road stand in the joints on both sides of its kerbstone, not on it', () => {
  const { weeds } = weedsByRoads();
  assert.ok(weeds.length > 10 && weeds.length % 2 === 0);
  for (let i = 0; i < weeds.length; i += 2) {
    const [gutter, behind] = [weeds[i], weeds[i + 1]],
      between = Math.hypot(gutter.line[0][0] - behind.line[0][0], gutter.line[0][1] - behind.line[0][1]);
    assert.ok(between - gutter.reach - behind.reach > KERB_WIDTH - 1e-6, `${between} m between the two rows`);
  }
});
