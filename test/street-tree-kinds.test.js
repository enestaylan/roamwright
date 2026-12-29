import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STREET_TREES, growStreetTrees, orderStreetTrees, streetTreeJobs } from '../geometry/plants/street-tree-kinds.js';

const topOf = ({ near: { position } }) => position.reduce((top, n, i) => (i % 3 === 1 ? Math.max(top, n) : top), 0);

test("a street's trees are of unlike heights, and the workers grow the very same", async () => {
  const names = ['heaven', 'small', 'small', 'cypress'],
    here = growStreetTrees(names, { seed: 5 });
  assert.deepEqual(Object.keys(here), ['heaven', 'small', 'cypress']);
  for (const [name, forms] of Object.entries(here)) assert.equal(forms.length, STREET_TREES[name].forms.length);
  assert.ok(topOf(here.heaven[0]) > topOf(here.small[0]) * 2);
  const [[job, work]] = Object.entries(streetTreeJobs()),
    done = [],
    pool = {
      run: async (name, order) => (done.push(name), done.length === 2 ? Promise.reject(new Error('gone')) : work(structuredClone(order))),
    };
  assert.deepEqual(await orderStreetTrees(pool, { species: names, seed: 5 }), here);
  assert.ok(done.length === 5 && done.every(name => name === job));
  assert.throws(() => growStreetTrees(['beanstalk']), /beanstalk.*plane, heaven/);
});
