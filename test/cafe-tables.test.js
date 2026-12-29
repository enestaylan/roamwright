import assert from 'node:assert/strict';
import test from 'node:test';
import { cafeTables } from '../geometry/rooms/cafe-tables.js';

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
