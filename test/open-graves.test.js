/** Graves in the open, by weight of their stones. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { openGraves } from '../geometry/towns/open-graves.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
function laid(words, groundAt) {
  const kit = houses.kitNew();
  return { kit, ...openGraves(houses.site({ ...kit, groundAt }, { seed: 5 }), { seed: 5, ...words }) };
}

test('graves lie within their ground, apart, each on the ground under it', () => {
  const slope = (x, z) => x * 0.2 - z * 0.1,
    { graves } = laid({ points: [[-20, -10], [20, -10], [0, 30]], count: 50, apart: 2 }, slope), // prettier-ignore
    spots = graves.map(({ at }) => [at.elements[12], at.elements[13], at.elements[14]]);
  assert.ok(spots.length > 40);
  spots.forEach(([x, y, z], i) => {
    assert.ok(Math.abs(y - slope(x, z)) < 1e-6);
    assert.ok(z >= -10 && z <= 30);
    for (const [ox, , oz] of spots.slice(i + 1)) assert.ok(Math.hypot(ox - x, oz - z) >= 2);
  });
});

test('its stones follow the weights: slabs, turbans of stone, crosses, heaps', () => {
  const amount = words => laid({ count: 30, wide: 40, mound: 0, ...words }).kit.stone.p.length,
    bare = amount({ stones: { none: 1 } });
  assert.equal(bare, 0);
  for (const kind of ['round', 'pointed', 'wound', 'cross']) assert.ok(amount({ stones: { [kind]: 1 } }) > 0, kind);
  assert.ok(amount({ stones: { none: 1 }, cairn: 1 }) > 0);
  assert.throws(() => amount({ stones: { obelisk: 1 } }), /no stone "obelisk".*cross/);
});
