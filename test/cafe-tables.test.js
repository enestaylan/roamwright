import assert from 'node:assert/strict';
import test from 'node:test';
import { cafeTables, tableWithChairs } from '../geometry/rooms/cafe-tables.js';

test('every table has its chairs drawn up to it, and what lies on one is within its edge', () => {
  const places = Array.from({ length: 12 }, (_, i) => [i * 3, (i % 3) * 3]),
    rows = cafeTables({ places, y: 0.1, paints: [0xff0000, 0x00ff00], bears: [['teaGlass', 1.5]], seed: 4 }),
    off = ([x, z]) => Math.min(...places.map(([a, b]) => Math.hypot(x - a, z - b))),
    of = thing => rows.filter(row => row.thing === thing).flatMap(row => row.places);
  assert.equal(of('roundTable').length, 12);
  assert.ok(of('chair').length >= 24 && of('chair').length < 48);
  for (const [x, z, yaw] of of('chair')) {
    assert.ok(off([x, z]) > 0.5 && off([x, z]) < 0.75);
    const ahead = [x + Math.sin(yaw) * 0.4, z + Math.cos(yaw) * 0.4];
    assert.ok(off(ahead) < off([x, z]), 'it looks at its table');
  }
  const broad = cafeTables({ places, wide: 0.9, off: 0.42, chair: 'wovenChair', seed: 4 }).find(row => row.thing === 'wovenChair');
  for (const place of broad.places) assert.ok(off(place) > 0.86 && off(place) < 1.02, 'one with arms stays off the table');
  assert.ok(of('teaGlass').length >= 12);
  for (const place of of('teaGlass')) assert.ok(off(place) < 0.4);
  assert.deepEqual(cafeTables({ places, seed: 4 }), cafeTables({ places, seed: 4 }));
});

test('a table a plan has stands with its chairs drawn up to it, each looking at it', () => {
  for (const [told, many] of [
    [{ chairs: 3 }, 3],
    [{ chairs: 4, wide: 1.2, deep: 0.7, turn: 0.4 }, 4],
  ]) {
    // prettier-ignore
    const [table, chairs, cup] = tableWithChairs([2, 1], { ...told, bears: [{ thing: 'paperCup', y: 0.74 }] });
    assert.deepEqual(table.places[0].slice(0, 2), [2, 1]);
    assert.equal(chairs.places.length, many);
    for (const [x, z, yaw] of chairs.places) {
      const far = Math.hypot(x - 2, z - 1);
      assert.ok(far > 0.5 && far < 1);
      assert.ok((Math.sin(yaw) * (2 - x) + Math.cos(yaw) * (1 - z)) / far > 0.95);
    }
    assert.ok(Math.hypot(cup.places[0][0] - 2, cup.places[0][1] - 1) < 0.35);
  }
});

test('round tables follow the chair circle and meet what stands on them', () => {
  const [table, , cup] = cafeTables({ places: [[1, 2]], wide: 0.8, high: 0.7, y: 0.2, bears: [['teaGlass', 1]] });
  assert.equal(table.deep, table.wide);
  assert.equal(table.high, 0.7);
  assert.equal(cup.y, table.y + table.high);
  const one = options => tableWithChairs([1, 2], { wide: 0.95, ...options })[0];
  assert.equal(one().deep, 0.95);
  assert.equal(one({ deep: 0.75, table: { thing: 'table' } }).deep, 0.75);
  assert.ok(!('deep' in one({ table: { thing: 'footTable' } })));
});
