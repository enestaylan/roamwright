// The distant trees must leave the individual plantations and open construction sites to the campus.
import assert from 'node:assert/strict';
import { test } from 'node:test';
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

test('distant crowns clear every local trunk, including isolated trees and road verges', () => {
  const stems = new PointBuckets(near, 8),
    { files } = farCountryJobs(aroundCampus)['far country']({ part: 'woods' });
  for (const { places } of files)
    for (let i = 0; i < places.length; i += 4) {
      const x = places[i],
        z = places[i + 2];
      assert.ok(!site(x, z), 'far tree on a building site');
      assert.ok(!stems.some(x, z, 2, tree => Math.hypot(x - tree.x, z - tree.z) < 2), `second tree at ${x}, ${z}`);
    }
});

test('the distant woods leave the close rows and their gaps open', () => {
  const { inside } = aroundCampus().woods;
  for (const tree of [...rows(260, 410, 550, 680), ...rows(1270, -1160, 1410, -880)])
    assert.ok(!inside(tree.x, tree.z, 'green'), `double planting at ${tree.x}, ${tree.z}`);
});
