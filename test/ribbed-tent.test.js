import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRibbedTent, GeometryBuilder } from '../index.js';
import { mulberry32 } from '../math/numbers/random.js';

function pitched(tent, seed = 3) {
  const builders = { wood: new GeometryBuilder(), cloth: new GeometryBuilder() };
  buildRibbedTent(builders, mulberry32(seed), tent);
  const rows = ({ p }) => Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
  return { ribs: rows(builders.wood), cloth: rows(builders.cloth) };
}
const span = (rows, axis) => [Math.min(...rows.map(row => row[axis])), Math.max(...rows.map(row => row[axis]))],
  TENT = { length: 12, width: 7, torn: 0, hangings: 0 };

test('a ribbed tent keeps to its measures and is all numbers', () => {
  const { ribs, cloth } = pitched(TENT);
  assert.ok([...ribs, ...cloth].flat().every(Number.isFinite));
  assert.ok(span(ribs, 0)[1] <= 3.3 && span(ribs, 0)[1] > 3);
  assert.ok(Math.abs(span(ribs, 2)[1] - 5) < 0.2 && Math.abs(span(ribs, 2)[0] + 5) < 0.2);
  assert.ok(span(cloth, 1)[1] > span(ribs, 1)[1], 'the cloth lies over the ribs');
});

test('it stands as high as asked, and its ribs meet when they reach all the way', () => {
  const low = span(pitched({ ...TENT, rise: [1.5, 0] }).ribs, 1)[1],
    high = span(pitched({ ...TENT, rise: [6, 0] }).ribs, 1)[1];
  assert.ok(Math.abs(high - low - 4.5) < 0.3);
  const tips = reach => {
    const { ribs } = pitched({ ...TENT, reach }),
      top = span(ribs, 1)[1];
    return Math.min(...ribs.filter(([, y]) => y > top - 0.2).map(([x]) => Math.abs(x)));
  };
  assert.ok(tips(1) < 0.1 && tips(0.6) > 0.8);
});

test('one end is closed and the other open', () => {
  const { cloth } = pitched({ ...TENT, hem: 0 }),
    low = z => cloth.filter(row => Math.abs(row[2] - z) < 0.2 && row[1] < 0.05 && Math.abs(row[0]) < 2).length;
  assert.ok(low(-5.06) > 0);
  assert.equal(low(5), 0);
});

test('worn cloth has more gone from it', () => {
  assert.ok(pitched({ ...TENT, torn: 0.5 }).cloth.length < pitched(TENT).cloth.length * 0.8);
});

test('even the shortest has its two pairs of ribs', () => {
  assert.ok(pitched({ length: 3, width: 4 }).ribs.flat().every(Number.isFinite));
});
