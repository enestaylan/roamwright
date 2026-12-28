import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildHouse } from '../geometry/towns/city-building.js';
import { buildQuarterPiece } from '../geometry/towns/city-quarter.js';
import { planMappedQuarter } from '../geometry/towns/mapped-quarter.js';
import { insidePolygon, polygonSides } from '../math/plane/polygon.js';

const box = (x0, x1, z0, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const HILL = {
  houses: [
    { outline: box(0, 12, 0, -14), height: 20, style: 'apartment', seed: 3 },
    { outline: box(12, 20, -14, 0) }, // drawn the other way round
    { outline: box(20, 30, 0, -10), storeys: 3, name: 'the corner' },
    { outline: box(2, 26, 24, 12) }, // over the way
  ],
  streets: [{ line: [[-30, 6], [90, 6]], width: 10 }], // prettier-ignore
  heightAt: x => -0.08 * x,
  seed: 5,
};

test('each side of a house is what the map says it looks at', () => {
  const { houses } = planMappedQuarter(HILL),
    [first, second, third, over] = houses;
  // the front is the side on the street
  assert.equal(first.sides[0], 'street');
  assert.deepEqual(
    polygonSides(first.footprint)[0].out.map(n => Math.round(n) + 0),
    [0, 1],
  );
  // it is deeper than the corner house: only the part of its wall that touches is shut
  assert.deepEqual([...second.sides].sort(), ['court', 'court', 'party', 'party', 'street']);
  assert.equal(third.sides.filter(side => side === 'party').length, 1);
  assert.equal(third.name, 'the corner');
  // houses over the way see each other
  const front = over.sides.indexOf('street');
  assert.ok(over.views[front].gap < 14 && over.views[front].rise > 8);
});

test('a house stands at its highest street and its walls follow the fall', () => {
  const { houses } = planMappedQuarter(HILL);
  for (const { footprint, falls, y, sides } of houses) {
    assert.equal(falls.length, footprint.length);
    const streets = falls.filter((_, i) => sides[i] === 'street').flat();
    assert.ok(Math.abs(Math.max(...streets)) < 0.01);
    polygonSides(footprint).forEach(({ from }, i) => assert.ok(Math.abs(y + falls[i][0] - HILL.heightAt(from[0])) < 0.05));
  }
  assert.ok(Math.abs(houses[0].falls[0].at(-1) - -0.96) < 0.03);
});

test('what the map tells holds, the rest comes from the seed, and every house can be built', () => {
  const plan = seed => planMappedQuarter({ ...HILL, seed }).houses,
    digest = houses => JSON.stringify(houses.map(({ look, ...house }) => [house, look.name]));
  assert.equal(digest(plan(5)), digest(plan(5)));
  assert.notEqual(digest(plan(5)), digest(plan(6)));
  assert.equal(plan(6)[0].height, 20);
  for (const house of plan(5)) {
    const { walls, glass } = buildHouse(house, { level: 1 });
    assert.ok(walls.faces > 100 && glass.faces > 4 && walls.position.every(Number.isFinite));
  }
});

test('a crowd of outlines that share walls has no two shops side by side that sell the same', () => {
  const houses = Array.from({ length: 9 }, (_, i) => ({
      outline: box(i * 9, i * 9 + 9, 0, -12),
      style: { like: 'apartment', grounds: [['shop', 1]] },
    })),
    { houses: planned } = planMappedQuarter({ ...HILL, houses, trade: { places: [] } }),
    goods = planned.map(({ trades }) => [...Object.values(trades).flat()][0].goods);
  goods.forEach((one, i) => i && assert.notEqual(one, goods[i - 1]));
});

test('what a world puts in the streets stands on their ground, and lanterns hang out over it', () => {
  const quarter = planMappedQuarter({
      ...HILL,
      things: [
        { kind: 'tables', x: 4, z: 3, yaw: 0, seats: 3 },
        { kind: 'parasol', x: 70, z: 3 },
      ],
      lanterns: { every: 9 },
      trees: [{ x: 8, z: 5 }],
    }),
    { items, trees } = quarter.fittings,
    hung = items.filter(({ kind }) => kind === 'bracket');
  assert.equal(items[0].y, HILL.heightAt(4));
  assert.equal(trees[0].y, HILL.heightAt(8));
  assert.ok(hung.length >= 2);
  for (const { x, z, ax, az } of hung)
    for (const { footprint } of quarter.houses)
      assert.ok(!insidePolygon(footprint, x - az * 0.5, z + ax * 0.5), 'a lantern hangs in a house');
  assert.ok(quarter.pieces.length >= 2);
  for (const piece of quarter.pieces) assert.ok(buildQuarterPiece(quarter, piece).faces > 0);
});

test('the street a side looks at is found however long and broad it is, and none that is too far', () => {
  const sidesBy = (middle, width) =>
    planMappedQuarter({ houses: [{ outline: box(100, 112, 0, -10) }], streets: [{ line: [[-900, middle], [900, middle]], width }] }).houses[0].sides; // prettier-ignore
  assert.equal(sidesBy(36, 62)[0], 'street', 'its middle is far away, its edge near');
  assert.equal(sidesBy(36, 56)[0], 'court', 'its edge is over the verge');
  assert.equal(sidesBy(-46, 62).filter(side => side === 'street').length, 1, 'the one behind it is not the front’s');
});

test('a block of which no house is known is divided into houses along its streets, or is one, after those the map knows', () => {
  const { houses } = planMappedQuarter({
      houses: [{ outline: box(-20, -8, 0, -10), name: 'known' }],
      blocks: [
        { outline: box(0, 60, 0, 44), widths: [8, 12] },
        { outline: box(70, 100, 44, 0), whole: true, kinds: [{ use: 'office', style: 'bank', storeys: [4, 4] }] }, // drawn the other way round
      ],
      streets: [{ line: [[-30, -5], [110, -5]], width: 10 }, { line: [[65, -10], [65, 50]], width: 9 }], // prettier-ignore
      seed: 3,
    }),
    [first, ...rest] = houses,
    hall = rest.at(-1);
  assert.equal(first.name, 'known');
  assert.ok(rest.length > 10, `${rest.length} houses`);
  assert.equal(hall.style, 'bank');
  assert.ok(insidePolygon(hall.footprint, 85, 22), 'the hall fills its block');
  // those in rows have a street before them and none reaches out of the block
  for (const { footprint, sides } of rest.slice(0, -1)) {
    assert.ok(sides.includes('party'));
    for (const [x, z] of footprint) assert.ok(x > -0.01 && x < 60.01 && z > -0.01 && z < 44.01);
  }
});
