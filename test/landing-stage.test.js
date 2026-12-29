import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { CARGO, cargoLot, planLots } from '../geometry/towns/cargo-lot.js';
import { aboutLandings, planBerths, planLandings, standPlanks } from '../geometry/towns/landing-plan.js';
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
  const [open, under] = [false, true].map(covered => built(cargoLot, { of: 'casks', wide: 3, deep: 2, high: 2, covered }));
  assert.ok(Math.abs(under.top - open.top) < 0.4 && under.solids.length === 1, 'under sailcloth');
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

test('a vessel lies alongside with planks up to her rail, and porters go in a file between her and the gate', () => {
  const shoreAt = (_x, z) => 50 - z,
    landings = planLandings({
      stages: [
        { x: 0, long: 22, wide: 4, berth: { ship: 'lateenCoaster', side: -1 } },
        { x: 40, long: 9, wide: 2 },
      ],
      ...{ shoreAt, heightAt: (x, z) => shoreAt(x, z) / 8, out: () => 200, isNorth: true },
    }),
    { moored, planks } = planBerths(landings),
    [, x, z] = moored[0],
    along = (z - landings[0].z) * Math.cos(landings[0].turn);
  assert.equal(moored.length, 1);
  assert.ok(Math.abs(x) > 4 && Math.abs(x) < 8 && along > 5 && along < 22, `beside the stage: ${x}, ${along}`);
  for (const plank of planks) {
    const head = plank.x + Math.sin(plank.turn) * plank.long;
    assert.ok(Math.sign(head) === Math.sign(x) && Math.abs(head) > 2.5 && Math.abs(head) < Math.abs(x), `up to her: ${head}`);
  }
  assert.ok(built(site => (standPlanks(planks, () => site), {}), {}).triangles > 50);

  const rows = aboutLandings(landings, { gates: [[4, 10]], porter: ['a', 'b'], file: 6, seed: 2 });
  assert.equal(rows.length, 12);
  const file = rows.slice(0, 6),
    phases = file.map(({ phase }) => phase).toSorted((a, b) => a - b);
  assert.ok(file.every(({ round, walk }) => round && walk.length === 7) && phases[5] - phases[0] > 0.6, 'spread along their round');
  assert.ok(Math.min(...file[0].walk.map(([, pz]) => pz), file[0].z) < 6, 'they go on into the town');
});

test('lots lie along a quay where it is free, each of its own size and of the goods that are told', () => {
  const quay = [[0, 0], [200, 0]], // prettier-ignore
    rows = [{ every: 4, back: [3, 8], taken: 1, of: ['casks', 'sacks'] }],
    lots = planLots(quay, rows, { isFree: ({ x }) => x < 100, seed: 3 });
  assert.ok(lots.length > 15 && lots.length <= 25);
  for (const { x, z, of, wide, deep, high } of lots) {
    assert.ok(x < 100 && Math.abs(z) >= 3 - 1e-9 && Math.abs(z) <= 8 && rows[0].of.includes(of));
    assert.ok(wide >= 1.4 && wide <= 3.1 && deep >= 1 && deep <= 2.1 && [1, 2, 3].includes(high));
  }
  assert.ok(
    new Set(lots.map(({ high }) => high)).size === 3 && lots.some(({ covered }) => covered) && lots.some(({ covered }) => !covered),
  );
});
