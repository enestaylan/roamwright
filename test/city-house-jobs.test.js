import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cityHouseJobs, orderPlainHouses } from '../geometry/towns/city-house-jobs.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';

test('the plain forms of the houses come in their order, from the workers or, where one fails, from the page', async () => {
  const houses = planQuarter({ seed: 7 }).houses.slice(0, 5),
    jobs = cityHouseJobs(),
    asked = [],
    pool = {
      async run(name, given) {
        asked.push(given.spec);
        if (asked.length === 3) throw new Error('a worker is gone');
        return jobs[name](given);
      },
    },
    plain = await orderPlainHouses(pool, houses);
  assert.deepEqual(asked, houses);
  assert.deepEqual(plain, await Promise.all(houses.map(house => jobs['city house']({ spec: house, level: 2 }))));
});
