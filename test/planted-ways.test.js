// What a road is planted with: rows, belts, hedges, each clear of the road, of one another and of what must stay open.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plantWays } from '../geometry/plants/planted-ways.js';
import { TREE_KINDS } from '../geometry/plants/tree-kinds.js';

const line = [[0, 0], [160, 0]], // prettier-ignore
  way = (...plants) => ({ line, width: 7, plants }),
  row = { kinds: ['lime', 'ash'], every: 6, run: 60, back: 3 };

test('a row stands on both sides, as far from the edge as told, no two trunks nearer than they need', () => {
  const planted = plantWays({ ways: [way(row)], seed: 5 });
  assert.ok(planted.length > 48 && planted.length < 56);
  assert.deepEqual(
    [1, -1].map(side => planted.some(({ z }) => Math.sign(z) === side)),
    [true, true],
  );
  for (const { x, z, kind } of planted) {
    assert.ok(Math.abs(Math.abs(z) - 6.5) < 0.6);
    assert.ok(row.kinds.includes(kind));
    assert.ok(planted.every(other => (other.x === x && other.z === z) || Math.hypot(other.x - x, other.z - z) > 2.4));
  }
  assert.deepEqual(plantWays({ ways: [way(row)], seed: 5 }), planted);
});

test('a belt has its depth and its side, ends at another road, and leaves open what is told', () => {
  const belt = { kinds: ['blackPine'], every: 5, back: 9, deep: 14, side: 1, loose: 0.8 },
    clear = [{ x: 40, z: 18, r: 8 }],
    planted = plantWays({
      ways: [way(belt), { line: [[100, -50], [100, 50]], width: 6 }], // prettier-ignore
      isFree: x => x > 10,
      clear,
      seed: 2,
    });
  assert.ok(planted.length > 60);
  for (const { x, z } of planted) {
    assert.ok(z > 8 && z < 32 && x > 10);
    assert.ok(Math.abs(x - 100) > 3);
    assert.ok(Math.hypot(x - 40, z - 18) >= 8);
  }
});

test('where the paving is wider than the way a row looks for its edge', () => {
  const edge = x => 6 + Math.floor(x / 40), // metres from the middle, another at every stretch
    row = { kinds: ['maple'], every: 5, back: 0.5, side: 1, seek: 9, loose: 0.1 },
    isFree = (x, z) => z > edge(x),
    planted = plantWays({ ways: [way(row)], isFree, seed: 4 });
  assert.ok(planted.length > 25);
  for (const { x, z } of planted) assert.ok(z > edge(x) && z < edge(x) + 1.2);
  assert.equal(plantWays({ ways: [way({ ...row, seek: 1 })], isFree, seed: 4 }).length, 0);
});

test('a hedge lies along its way and has no single pieces', () => {
  const hedge = { kinds: ['clipped'], every: 1, back: 2, side: -1, isHedge: true, needs: 0.4, loose: 0 },
    clear = [20, 23.2, 26.4].map(x => ({ x, z: -5.5, r: 1.1 })),
    planted = plantWays({ ways: [way(hedge)], clear, seed: 3 });
  assert.ok(planted.length > 130);
  assert.ok(planted.every(({ turn }) => Math.abs(turn) < 1e-9));
  // between the things that stand there it would be one piece or two
  assert.ok(!planted.some(({ x }) => x > 20 && x < 26.4));
});

test('the trees of avenues and roadsides are kinds of the engine', () => {
  for (const name of ['poplar', 'silverPoplar', 'lime', 'chestnut', 'plum', 'juniper', 'birch', 'plane', 'locust'])
    assert.ok(name in TREE_KINDS, name);
});
