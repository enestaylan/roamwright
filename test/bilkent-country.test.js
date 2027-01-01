// The distant trees must leave the individual plantations and open construction sites to the campus.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layCountry } from '../geometry/ground/laid-country.js';
import { treeStems } from '../geometry/maps/map-woods.js';
import { TREE_ROOM } from '../examples/bilkent/around/fields.js';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { clearOfTrees, standingPlaces } from '../examples/bilkent/standing.js';
import { FORMS } from '../examples/bilkent/planting-places.js';
import { farCountryJobs } from '../geometry/towns/far-country.js';
import { insideFootprints, onWays, PointBuckets } from '../geometry/ground/point-buckets.js';
import { aroundCampus } from '../examples/bilkent/around/country.js';
import { builtAt, treesAround } from '../examples/bilkent/country.js';
import { SITE_COVER } from '../examples/bilkent/data/since-the-map.js';
import { FAR_ROADS, ROUND_ROADS, openPlaces } from '../examples/bilkent/outskirts.js';

const near = treesAround(),
  site = insideFootprints(SITE_COVER.map(({ points }) => points)),
  rows = (x0, z0, x1, z1) => near.filter(({ x, z, isPlanted }) => isPlanted && x > x0 && x < x1 && z > z0 && z < z1);

test('the wood west of the fence has tall trees, the rows above Mayfest thin out southwards and the valley keeps its glades', () => {
  // around/49, north/51 and around/53. Count in hectares, away from the lips of the plots.
  const west = rows(-604, -520, -504, -420),
    ridge = rows(430, 80, 530, 180),
    south = rows(340, 430, 440, 530),
    valley = rows(1310, -1160, 1410, -1060);
  assert.ok(west.filter(({ size }) => size >= 1).length >= 130, 'western plantation');
  assert.ok(rows(-507, -489, -489, -454).length >= 5, 'pines by the wire at the western bend');
  assert.ok(ridge.length > 180 && south.length > 8 && south.length < ridge.length / 2, 'south slope');
  assert.ok(valley.length > 8 && valley.length < 85, 'open valley');
});

test('country trees leave roads, courts, buildings and both building sites bare', () => {
  const inUse = insideFootprints(openPlaces()),
    onRoad = onWays([...ROUND_ROADS, ...FAR_ROADS], 2);
  for (const { x, z } of near) assert.ok(!site(x, z) && !builtAt(x, z) && !inUse(x, z) && !onRoad(x, z), `tree at ${x}, ${z}`);
});

test('distant crowns clear the entire local planting on both sides of the ground boundary', () => {
  const ground = campusGround(laidPlans),
    land = layCountry(ground),
    { trees } = standingPlaces({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
    local = treeStems(trees),
    stems = new PointBuckets(local, 8),
    trunks = Float32Array.from(local.flatMap(({ x, z }) => [x, z])),
    { files } = farCountryJobs(aroundCampus)['far country']({ part: 'woods', trunks, treeRoom: TREE_ROOM });
  assert.ok(TREE_ROOM >= 2 && local.length && files.length);
  const conflicts = [];
  for (const { places } of files)
    for (let i = 0; i < places.length; i += 4) {
      const x = places[i],
        z = places[i + 2];
      assert.ok(!site(x, z), 'far tree on a building site');
      if (stems.some(x, z, TREE_ROOM, tree => Math.hypot(x - tree.x, z - tree.z) < TREE_ROOM)) conflicts.push([x, z]);
    }
  assert.deepEqual(conflicts, []);
});

test('the distant woods leave the close rows and their gaps open', () => {
  const { inside } = aroundCampus().woods;
  for (const tree of [...rows(260, 410, 550, 680), ...rows(1270, -1160, 1410, -880)])
    assert.ok(!inside(tree.x, tree.z, 'green'), `double planting at ${tree.x}, ${tree.z}`);
});

test('a pine on the way to the staff houses leaves room for the eye and the first three metres of sight', () => {
  const form = FORMS.findIndex(({ name }) => name === 'blackPine');
  assert.ok(form >= 0);
  const isFree = clearOfTrees(new Float32Array([84.268, 0, -343.273, 0.667, (form + 0.5) / FORMS.length]));
  assert.equal(isFree(83, -341, 2.6, 0), false);
  assert.equal(isFree(83, -341, 0.7, 3), false);
  assert.equal(isFree(83, -341, 0.7, 3.01), true);
  assert.equal(isFree(84.3, -343, 0.7, 4), false);
});
