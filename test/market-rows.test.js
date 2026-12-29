// A market as rows: its stalls stand along the lines and in nobody's way, each trade has goods that can be built, and who sells stands behind.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { MARKET_GOODS } from '../geometry/props/market-kinds.js';
import { standOnGround } from '../geometry/props/on-ground.js';
import { planMarket } from '../geometry/towns/market-rows.js';

const lines = [{ line: [[0, 0], [40, 0]], every: 4 }, { line: [[40, 9], [0, 9]], every: 4 }], // prettier-ignore
  built = rows => {
    const houses = createHouseKit({ shapes: createUnitShapes() }),
      kit = houses.kitNew();
    for (const { thing, x, z, yaw, words } of rows) standOnGround(houses.site(kit, { seed: 1 }), thing, { x, z, yaw, ...words });
    return Object.values(kit).reduce((sum, builder) => sum + (builder?.count ?? 0), 0) / 3;
  };

test('stalls stand along the lines, sellers behind them and buyers before', () => {
  const { things, sellers, buyers } = planMarket({ lines, laid: 0, sellers: ['greek'], buyers: ['judge'], seed: 4 }),
    stalls = things.filter(({ thing }) => thing === 'stall');
  assert.equal(stalls.length, 20);
  assert.equal(sellers.length, 20);
  assert.ok(buyers.length > 8 && buyers.every(({ look }) => look === 'judge') && sellers.every(({ look }) => look === 'greek'));
  // the ground between the two lines is free of stalls, and those who buy stand in it
  for (const { z } of stalls) assert.ok(z < 0.01 || z > 8.99);
  for (const { z } of buyers) assert.ok(z > -0.6 && z < 9.6, `${z}`);
  for (const { z } of sellers) assert.ok(z < 0 || z > 9, `${z}`);
  assert.ok(new Set(stalls.map(({ words }) => words.awning.canvas)).size > 3, 'their cloths differ');
  assert.deepEqual(planMarket({ lines, seed: 4 }), planMarket({ lines, seed: 4 }));
});

test('every trade can be built, some lay their goods on the ground, and what nobody sells is refused', () => {
  for (const of of Object.keys(MARKET_GOODS)) {
    const triangles = built(planMarket({ lines: [{ line: [[0, 0], [4, 0]], every: 4 }], goods: [of], laid: 0 }).things); // prettier-ignore
    assert.ok(triangles > 400 && triangles < 16000, `${of}: ${triangles} triangles`);
  }
  const sitting = planMarket({ lines, laid: 0, seated: 1 }),
    stools = sitting.things.filter(({ thing }) => thing === 'stool');
  assert.ok(sitting.sellers.every(({ does }) => does === 'sit'));
  assert.deepEqual(stools.map(({ x, z }) => [x, z]), sitting.sellers.map(({ x, z }) => [x, z]), 'each on a stool of his own'); // prettier-ignore
  const onCloths = planMarket({ lines, goods: ['fruit', 'pots', 'greens'], laid: 1 });
  assert.ok(onCloths.things.every(({ thing }) => thing.startsWith('laid')) && onCloths.sellers.every(({ does }) => does === 'ground'));
  assert.ok(built(onCloths.things.slice(0, 3)) > 500 && built([{ thing: 'tollTable', x: 0, z: 0, yaw: 0 }]) > 300);
  assert.throws(() => planMarket({ lines, goods: ['cannon'] }), /nobody sells "cannon"/);
});
