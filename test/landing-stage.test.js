import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { CARGO, cargoLot } from '../geometry/towns/cargo-lot.js';
import { landingStage } from '../geometry/towns/landing-stage.js';

const houses = createHouseKit({ shapes: createUnitShapes() });

// Builds one by itself: its joints, its triangles and how high it reaches.
function built(part, own) {
  const kit = houses.kitNew(),
    made = part(houses.site(kit, { seed: 3 }), own);
  let [triangles, top] = [0, -Infinity];
  for (const builder of Object.values(kit)) {
    if (!builder?.count) continue;
    triangles += builder.count / 3;
    for (let i = 1; i < builder.count; i += 3) top = Math.max(top, builder.positions[i]);
  }
  return { ...made, triangles, top };
}

test('a lot is heaped of whatever goods, as broad and as high as told, and nothing in it hangs in the air', () => {
  for (const of of Object.keys(CARGO)) assert.ok(built(cargoLot, { of, detail: 1 }).triangles > 50, of);
  const [one, three] = [1, 3].map(high => built(cargoLot, { of: 'crates', wide: 3, deep: 2.4, high, full: 1 }));
  assert.ok(Math.abs(one.top - 0.45) < 0.08 && Math.abs(three.top - 1.35) < 0.08, `${one.top}, ${three.top}`);
  assert.ok(built(cargoLot, { of: 'casks', wide: 4, deep: 3, high: 1 }).triangles > 3 * built(cargoLot, { of: 'casks', wide: 1, deep: 1, high: 1 }).triangles); // prettier-ignore
  assert.equal(built(cargoLot, { of: 'jars', full: 0 }).solids.length, 0, 'where nothing lies nothing stops one');
  assert.throws(() => built(cargoLot, { of: 'gold' }), /there is no "gold"/);
});

test("a merchant's stage, a fisherman's jetty and a bare pier are the same thing with other words", () => {
  const merchant = built(landingStage, { long: 16, wide: 4, goods: ['casks', 'sacks', 'jars'], ashore: 3, laden: 1 }),
    fisher = built(landingStage, { long: 7, wide: 1.6, goods: ['nets'], racks: 2, ashore: 0 }),
    bare = built(landingStage, { long: 30, wide: 2, goods: [], racks: 0, ropes: 0, solid: false });
  assert.ok(merchant.hands.length >= 9 && fisher.hands.length < merchant.hands.length);
  assert.equal(bare.hands.length, 0);
  assert.equal(bare.solids.length, 0);
  assert.ok(bare.triangles < merchant.triangles);
  for (const [{ end }, long] of [[merchant, 16], [fisher, 7], [bare, 30]]) assert.ok(Math.abs(end.at.elements[14] - long) < 1e-6); // prettier-ignore
  for (const { at, wide, deep } of merchant.solids.filter(({ round }) => !round))
    assert.ok(Math.abs(at.elements[12]) + wide / 2 > 0.4 && deep > 0, 'the way along its middle stays free');
});
