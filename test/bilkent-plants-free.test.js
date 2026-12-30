// What the estates' workers plant and set up keeps out of every house of the map and off every carriageway, whoever laid it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { coffeeGrounds } from '../examples/bilkent/coffee-house/grounds.js';
import { builtAt } from '../examples/bilkent/country.js';
import { estateJobs } from '../examples/bilkent/estates/work.js';
import { ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { clearGround } from '../geometry/towns/clear-ground.js';

const isOffRoads = clearGround({ roads: [...ROUND_ROADS, ...coffeeGrounds.areas.filter(({ line }) => line)], verge: 0 }),
  jobs = estateJobs(),
  { hedges, bushes, blooms } = jobs['estate hedges'](),
  spots = rows => rows.map(([x, z]) => ({ x, z }));

for (const [what, list] of Object.entries({ trees: jobs['estate trees'](), hedges, bushes: spots(bushes), flowers: spots(blooms) }))
  test(`no ${what} of the estates in a house or on a road`, () => {
    assert.ok(list.length > 100);
    const wrong = list.filter(({ x, z }) => builtAt(x, z) || !isOffRoads(x, z)).map(({ x, z }) => `${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.deepEqual(wrong, []);
  });
