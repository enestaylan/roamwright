// What the estates' workers plant and set up keeps out of every house of the map and off every carriageway, whoever laid it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { coffeeGrounds } from '../examples/bilkent/coffee-house/grounds.js';
import { builtAt } from '../examples/bilkent/country.js';
import { estateJobs } from '../examples/bilkent/estates/work.js';
import { campusGround, isSoil } from '../examples/bilkent/ground.js';
import { greenTrees } from '../examples/bilkent/green/planting.js';
import { GREEN_ROUNDED } from '../examples/bilkent/green/things.js';
import { ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { clearGround } from '../geometry/towns/clear-ground.js';

const isOffRoads = clearGround({ roads: [...ROUND_ROADS, ...coffeeGrounds.areas.filter(({ line }) => line)], verge: 0 }),
  { surfaceAt } = layCountry(campusGround(laidPlans)),
  jobs = estateJobs(),
  { hedges, bushes, blooms } = jobs['estate hedges'](),
  spots = rows => rows.map(([x, z]) => ({ x, z }));

for (const [what, list] of Object.entries({ trees: jobs['estate trees'](), hedges, bushes: spots(bushes), flowers: spots(blooms) }))
  test(`no ${what} of the estates in a house, on a road, in a car park or on any other paving`, () => {
    assert.ok(list.length > 100);
    const isWrong = ({ x, z }) => builtAt(x, z) || !isOffRoads(x, z) || !isSoil(surfaceAt(x, z)),
      wrong = list.filter(isWrong).map(({ x, z }) => `${x.toFixed(1)}, ${z.toFixed(1)}: ${surfaceAt(x, z)}`);
    assert.deepEqual(wrong, []);
  });

test('no trunk of the green stands in a bench, a table or a hydrant', () => {
  const inside = greenTrees().flatMap(({ kind, x, z }) =>
    GREEN_ROUNDED.filter(thing => Math.hypot(thing.x - x, thing.z - z) < Math.min(thing.r, 0.9) + 0.2).map(
      thing => `${kind} at ${x.toFixed(1)}, ${z.toFixed(1)} in what stands at ${thing.x}, ${thing.z}`,
    ),
  );
  assert.deepEqual(inside, []);
});
