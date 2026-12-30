// The trees of a park: each kind stands in its own habit, and none is a weight on the page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PARK_TREES, treeForms } from '../geometry/plants/park-tree-kinds.js';
import { growStreetTrees, orderStreetTrees, streetTreeJobs } from '../geometry/plants/street-tree-kinds.js';

const grown = growStreetTrees(Object.keys(PARK_TREES), { kinds: PARK_TREES, seed: 3 });

// How high and how broad a tree is, and how high its lowest leaf hangs.
function sizeOf({ near: { position, aLeaf } }) {
  let [high, broad, low] = [0, 0, Infinity];
  for (let i = 0; i < aLeaf.length; i++) {
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
    high = Math.max(high, y);
    broad = Math.max(broad, Math.hypot(x, z));
    if (aLeaf[i] > 0) low = Math.min(low, y);
  }
  return { high, broad: broad * 2, low };
}

test('each kind of tree has its own habit', () => {
  const size = Object.fromEntries(Object.entries(grown).map(([name, [first]]) => [name, sizeOf(first)]));
  assert.ok(size.poplar.high > 14 && size.poplar.high > size.poplar.broad * 2.4, 'a poplar is a column');
  assert.ok(size.blueSpruce.low < 0.6, 'a blue spruce has boughs to the ground');
  assert.ok(size.plane.low > 1.3 && size.plane.broad > 6, 'one walks under a plane');
  assert.ok(size.plum.high < 7);
  assert.ok(size.youngBirch.low < 1.4 && size.birch.low > 2, 'a young birch is green almost to the grass');
  assert.ok(size.willow.low < 1.2 && size.willow.high > 6, 'a willow trails its branches to the ground');
  assert.ok(size.juniper.high < 1.8 && size.juniper.broad > size.juniper.high * 2, 'a juniper lies over its bed');
  assert.ok(size.privet.high < 2.2 && size.privet.low < 0.4);
});

test('a kind has forms unlike each other, and a lighter tree for the distance', () => {
  for (const [name, forms] of Object.entries(grown)) {
    assert.equal(forms.length, PARK_TREES[name].forms.length);
    for (const { near, far } of forms) {
      assert.ok(near.index.length / 3 < 60000, `${name}: ${near.index.length / 3} triangles`);
      assert.ok(far.index.length < near.index.length * 0.5, name);
    }
  }
});

test('a named tree keeps its form through a single-precision placement', () => {
  const { forms, pick } = treeForms();
  for (const form of forms) {
    const share = form.index / PARK_TREES[form.name].forms.length;
    assert.equal(forms[Math.floor(Math.fround(pick(form.name, share)) * forms.length)], form);
  }
  assert.throws(() => pick('missing', 0.5), RangeError);
});

test('the worker takes the picture from the same lighter tree and omits only the unused third mesh', async () => {
  const jobs = streetTreeJobs({ bake: ({ geometry }) => ({ vertices: geometry.position.length / 3 }) }),
    pool = { run: async (job, order) => jobs[job](order) },
    {
      birch: [tree],
    } = await orderStreetTrees(pool, { species: ['birch'], kinds: PARK_TREES, seed: 3, picture: true });
  assert.equal(tree.distant, undefined);
  assert.deepEqual(tree.near, grown.birch[0].near);
  assert.deepEqual(tree.far, grown.birch[0].far);
  assert.equal(tree.row.vertices, tree.far.position.length / 3);
});
