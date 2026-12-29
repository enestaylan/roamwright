/** The houses of an old town by chance: the same chance gives the same house, and a town's own shares and colours hold. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { oldTownHouse } from '../geometry/towns/overhung-houses.js';
import { mixedTownHouse, OLD_TOWN_MIX } from '../geometry/towns/old-town-mix.js';
import { mulberry32 } from '../math/numbers/random.js';

const town = (mix, count = 400) => {
    const chance = mulberry32(5);
    return Array.from({ length: count }, () => mixedTownHouse(chance, mix));
  },
  shareOf = (houses, kind) => houses.filter(house => house.kind === kind).length / houses.length;

test('a town has its houses in the shares it is told, and the same each time', () => {
  assert.deepEqual(town(), town());
  assert.ok(Math.abs(shareOf(town(), 'tallStone') - OLD_TOWN_MIX.share.stone) < 0.08);
  assert.equal(shareOf(town({ share: { stone: 1 } }), 'tallStone'), 1);
  assert.equal(shareOf(town({ share: { stone: 0, low: 0 } }), 'overhung'), 1);
  const leaning = town({ share: { stone: 0, low: 0, bay: 1 }, bays: false });
  assert.ok(leaning.every(({ parts }) => !parts.upper.bay && parts.upper.out >= 0.5 && parts.upper.out <= 1));
});

test('its colours are its own, and those of the doors change without another house', () => {
  const doors = seed => ({ dye: mulberry32(seed), colours: { tiles: [0x123456], doors: [1, 2, 3, 4] } }),
    [one, other] = [town(doors(1)), town(doors(2))],
    leaves = houses => houses.map(({ parts }) => parts.ground.leaf),
    rest = houses => houses.map(({ kind, parts }) => [kind, parts.roof, parts.ground.wall, parts.upper?.wall]);
  assert.ok(one.every(({ parts }) => parts.roof.roof === 0x123456));
  assert.notDeepEqual(leaves(one), leaves(other));
  assert.deepEqual(rest(one), rest(other));
});

test('each kind it gives can be built', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() });
  for (const kind of ['overhung', 'tallStone', 'lowStone']) {
    const words = town().find(house => house.kind === kind);
    assert.ok(oldTownHouse(houses.site(houses.kitNew(), { seed: 2 }), { wide: 7, deep: 8, ...words }).solids.length, kind);
  }
});
